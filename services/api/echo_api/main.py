import httpx

import asyncio
from contextlib import asynccontextmanager
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from uuid import uuid4
from .ai import router as ai_router
import fitz
import websockets
from docx import Document as DocxDocument
from fastapi import (
    FastAPI,
    File,
    HTTPException,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    Depends,
    Query,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, desc, select, text, update
from sqlalchemy.ext.asyncio import AsyncSession

from .config import settings
from .database import SessionLocal, engine, get_db, init_db
from .models import (
    ActionItem,
    Chunk,
    Decision,
    Document,
    KnowledgeUnit,
    Meeting,
    Relationship,
    TranscriptSegment,
)



def supabase_storage_enabled() -> bool:
    if not settings.supabase_url.strip():
        raise RuntimeError("SUPABASE_URL is missing.")

    if not settings.supabase_service_role_key.strip():
        raise RuntimeError("SUPABASE_SERVICE_ROLE_KEY is missing.")

    return True


def supabase_storage_url(object_path: str) -> str:
    from urllib.parse import quote

    bucket = quote(settings.supabase_storage_bucket, safe="")
    path = quote(object_path, safe="/")

    return (
        f"{settings.supabase_url.rstrip('/')}"
        f"/storage/v1/object/{bucket}/{path}"
    )


def supabase_storage_headers() -> dict:
    key = settings.supabase_service_role_key.strip()

    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
    }


async def upload_to_supabase(
    object_path: str,
    content: bytes,
    content_type: str | None,
) -> None:
    headers = supabase_storage_headers()
    headers["Content-Type"] = content_type or "application/octet-stream"

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                supabase_storage_url(object_path),
                content=content,
                headers=headers,
            )

        if response.is_error:
            raise HTTPException(
                status_code=502,
                detail=f"Supabase upload failed: {response.text[:500]}",
            )

    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not connect to Supabase Storage: {str(exc)}",
        )


async def delete_from_supabase(object_path: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.delete(
                supabase_storage_url(object_path),
                headers=supabase_storage_headers(),
            )

        if response.is_error:
            raise HTTPException(
                status_code=502,
                detail=f"Supabase deletion failed: {response.text[:500]}",
            )

    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not connect to Supabase Storage: {str(exc)}",
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Fail startup if the cloud database is unavailable or schema creation fails.
    await init_db()
    yield


app = FastAPI(
    title="ECHO API",
    version="0.2.0",
    description="Desktop companion and organizational memory API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(ai_router)

@app.get("/health")
async def health():
    # Railway receives a failure status if PostgreSQL cannot answer.
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable",
        )

    return {
        "status": "ok",
        "service": "echo-api",
        "database": "connected",
        "deepgram_configured": bool(settings.deepgram_api_key.strip()),
        "adaption_configured": bool(settings.adaption_api_key.strip()),
        "supabase_storage_configured": bool(
            settings.supabase_url.strip()
            and settings.supabase_service_role_key.strip()
        ),
    }


class MeetingCreate(BaseModel):
    title: str = Field(default="Untitled meeting", max_length=500)
    source: str = "desktop"


class MeetingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    source: str
    status: str
    started_at: datetime
    ended_at: datetime | None = None
    transcript_text: str = ""


class SearchHit(BaseModel):
    kind: str
    id: str
    title: str
    snippet: str
    source: str | None = None


def split_text(text: str, size: int = 1200, overlap: int = 150) -> list[str]:
    cleaned = re.sub(r"\n{3,}", "\n\n", text).strip()

    if not cleaned:
        return []

    chunks = []
    start = 0

    while start < len(cleaned):
        end = min(len(cleaned), start + size)

        if end < len(cleaned):
            boundary = cleaned.rfind(
                "\n",
                start + int(size * 0.65),
                end,
            )
            if boundary > start:
                end = boundary

        chunks.append(cleaned[start:end].strip())

        if end >= len(cleaned):
            break

        start = max(end - overlap, start + 1)

    return [chunk for chunk in chunks if chunk]


def extract_text(filename: str, content: bytes) -> str:
    suffix = Path(filename).suffix.lower()

    if suffix == ".pdf":
        with fitz.open(stream=content, filetype="pdf") as pdf:
            return "\n\n".join(
                page.get_text("text") for page in pdf
            )

    if suffix == ".docx":
        import io

        doc = DocxDocument(io.BytesIO(content))
        parts = [
            paragraph.text
            for paragraph in doc.paragraphs
            if paragraph.text.strip()
        ]

        for table in doc.tables:
            for row in table.rows:
                parts.append(
                    " | ".join(cell.text.strip() for cell in row.cells)
                )

        return "\n".join(parts)

    if suffix in {".txt", ".md"}:
        return content.decode("utf-8-sig", errors="replace")

    raise HTTPException(
        status_code=415,
        detail="Supported file types: PDF, DOCX, TXT and MD",
    )


@app.post("/api/ingest")
async def ingest_file(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    filename = file.filename or "document"
    suffix = Path(filename).suffix.lower()

    if suffix not in {".pdf", ".docx", ".txt", ".md"}:
        raise HTTPException(
            status_code=415,
            detail="Supported file types: PDF, DOCX, TXT and MD",
        )

    if settings.max_upload_mb < 1:
        raise HTTPException(status_code=500, detail="Invalid server upload limit")

    # Validate cloud storage configuration before accepting the file.
    try:
        supabase_storage_enabled()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    max_bytes = settings.max_upload_mb * 1024 * 1024
    content = await file.read(max_bytes + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty",
        )

    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the {settings.max_upload_mb} MB upload limit",
        )

    extracted = extract_text(filename, content)

    if not extracted.strip():
        raise HTTPException(
            status_code=422,
            detail="No readable text was found in this document",
        )

    digest = hashlib.sha256(content).hexdigest()

    existing = await db.scalar(
        select(Document).where(Document.sha256 == digest)
    )

    if existing:
        return {
            "status": "duplicate",
            "document_id": existing.id,
            "filename": existing.filename,
            "chunks": 0,
            "message": "This exact file has already been ingested.",
        }

    safe_name = re.sub(
        r"[^A-Za-z0-9._-]+",
        "_",
        Path(filename).name,
    )[:120]

    
    stored_name = f"{uuid4().hex}_{safe_name}"

    supabase_storage_enabled()

    storage_path = f"documents/{stored_name}"

    await upload_to_supabase(
        object_path=storage_path,
        content=content,
        content_type=file.content_type,
    )

    try:
        document = Document(
            filename=filename,
            mime_type=file.content_type,
            storage_path=storage_path,
            sha256=digest,
            extracted_text=extracted,
            status="processed",
        )

        db.add(document)
        await db.flush()

        chunks = split_text(extracted)
        for index, chunk in enumerate(chunks):
            db.add(
                Chunk(
                    document_id=document.id,
                    chunk_index=index,
                    content=chunk,
                )
            )

        await db.commit()
        await db.refresh(document)
    except Exception:
        await db.rollback()
        # Avoid leaving an uploaded object behind if the DB transaction fails.
        try:
            await delete_from_supabase(storage_path)
        except Exception as cleanup_error:
            print(f"[ECHO] Storage cleanup required for {storage_path}: {cleanup_error}")
        raise

    return {
        "status": "processed",
        "document_id": document.id,
        "filename": document.filename,
        "characters": len(extracted),
        "chunks": len(chunks),
        "preview": extracted[:500],
    }


@app.get("/api/documents")
async def list_documents(db: AsyncSession = Depends(get_db)):
    result = await db.scalars(
        select(Document).order_by(desc(Document.created_at))
    )
    documents = list(result.all())

    # Count documents sharing the same SHA-256 hash.
    hash_counts = {}
    for document in documents:
        if document.sha256:
            hash_counts[document.sha256] = (
                hash_counts.get(document.sha256, 0) + 1
            )

    response = []

    for document in documents:
        # File bytes are stored in Supabase Storage, not on the API server.
        # This field remains null because the current Document model does not
        # persist the original file size.
        file_size = None

        response.append({
            "id": document.id,
            "filename": document.filename,
            "mime_type": document.mime_type,
            "status": document.status,
            "sha256": document.sha256,
            "created_at": document.created_at,
            "file_size": file_size,
            "characters": len(document.extracted_text or ""),
            "duplicate_count": (
                hash_counts.get(document.sha256, 1)
                if document.sha256
                else 1
            ),
        })

    return response


@app.delete("/api/documents/{document_id}")
async def delete_document(
    document_id: str,
    db: AsyncSession = Depends(get_db),
):
    document = await db.get(Document, document_id)

    if not document:
        raise HTTPException(
            status_code=404,
            detail="Document not found",
        )

    
    # All document files are stored in Supabase Storage.
    cloud_object_path = document.storage_path

    # Preserve knowledge units and decisions.
    # Only remove their reference to this document.
    await db.execute(
        update(KnowledgeUnit)
        .where(KnowledgeUnit.source_document_id == document_id)
        .values(source_document_id=None)
    )

    # Explicitly delete searchable chunks.
    await db.execute(
        delete(Chunk).where(Chunk.document_id == document_id)
    )

    filename = document.filename

    await db.delete(document)
    await db.commit()

    # The database deletion is committed. Cloud cleanup is attempted afterward;
    # if Storage is temporarily unavailable, report the orphan for later cleanup.
    storage_deleted = True
    if cloud_object_path:
        try:
            await delete_from_supabase(cloud_object_path)
        except Exception as cleanup_error:
            storage_deleted = False
            print(
                f"[ECHO] Storage cleanup pending for {cloud_object_path}: "
                f"{cleanup_error}"
            )

    return {
        "status": "deleted",
        "document_id": document_id,
        "filename": filename,
        "storage_deleted": storage_deleted,
        "message": (
            "Document and searchable chunks deleted."
            if storage_deleted
            else "Database record deleted; cloud file cleanup is pending."
        ),
    }

@app.get("/api/search")
async def search_memory(
    q: str,
    limit: int = 10,
    db: AsyncSession = Depends(get_db),
):
    query = q.strip()

    if len(query) < 2:
        raise HTTPException(
            status_code=400,
            detail="Search query must contain at least 2 characters",
        )

    limit = max(1, min(limit, 30))
    pattern = f"%{query}%"

    chunk_rows = (
        await db.execute(
            select(Chunk, Document)
            .join(Document, Chunk.document_id == Document.id)
            .where(Chunk.content.ilike(pattern))
            .limit(limit)
        )
    ).all()

    meeting_rows = (
        await db.execute(
            select(Meeting)
            .where(Meeting.transcript_text.ilike(pattern))
            .order_by(desc(Meeting.started_at))
            .limit(limit)
        )
    ).scalars().all()

    hits = []

    for chunk, document in chunk_rows:
        position = chunk.content.lower().find(query.lower())
        start = max(0, position - 130) if position >= 0 else 0

        hits.append({
            "kind": "document",
            "id": document.id,
            "title": document.filename,
            "snippet": chunk.content[start:start + 360],
            "source": "uploaded document",
        })

    for meeting in meeting_rows:
        position = meeting.transcript_text.lower().find(query.lower())
        start = max(0, position - 130) if position >= 0 else 0

        hits.append({
            "kind": "meeting",
            "id": meeting.id,
            "title": meeting.title,
            "snippet": meeting.transcript_text[start:start + 360],
            "source": "meeting transcript",
        })

    return {
        "query": query,
        "count": len(hits),
        "results": hits[:limit],
    }


@app.post("/api/meetings", response_model=MeetingOut)
async def create_meeting(
    payload: MeetingCreate,
    db: AsyncSession = Depends(get_db),
):
    meeting = Meeting(
        title=payload.title.strip() or "Untitled meeting",
        source=payload.source,
        status="recording",
        transcript_text="",
    )

    db.add(meeting)
    await db.commit()
    await db.refresh(meeting)

    return meeting


@app.get("/api/meetings", response_model=list[MeetingOut])
async def list_meetings(db: AsyncSession = Depends(get_db)):
    result = await db.scalars(
        select(Meeting)
        .order_by(desc(Meeting.started_at))
        .limit(50)
    )

    return list(result.all())


@app.get("/api/decisions")
async def list_decisions(
    limit: int = Query(default=200, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Return the source-backed organizational decision ledger."""
    rows = (await db.execute(
        select(Decision, KnowledgeUnit)
        .join(KnowledgeUnit, Decision.knowledge_unit_id == KnowledgeUnit.id)
        .order_by(desc(Decision.decided_at), desc(KnowledgeUnit.created_at))
        .limit(limit)
    )).all()
    if not rows:
        return []

    units = {unit.id: unit for _, unit in rows}
    unit_ids = list(units)
    relationships = (await db.scalars(
        select(Relationship).where(
            Relationship.from_unit_id.in_(unit_ids)
            | Relationship.to_unit_id.in_(unit_ids)
        )
    )).all()
    related_ids = {
        relation.to_unit_id if relation.from_unit_id in units else relation.from_unit_id
        for relation in relationships
    }
    related_units = {}
    if related_ids:
        related_units = {
            unit.id: unit for unit in (await db.scalars(
                select(KnowledgeUnit).where(KnowledgeUnit.id.in_(related_ids))
            )).all()
        }

    meeting_ids = {unit.source_meeting_id for unit in units.values() if unit.source_meeting_id}
    document_ids = {unit.source_document_id for unit in units.values() if unit.source_document_id}
    meetings = {}
    documents = {}
    if meeting_ids:
        meetings = {
            meeting.id: meeting for meeting in (await db.scalars(
                select(Meeting).where(Meeting.id.in_(meeting_ids))
            )).all()
        }
    if document_ids:
        documents = {
            document.id: document for document in (await db.scalars(
                select(Document).where(Document.id.in_(document_ids))
            )).all()
        }

    decision_by_unit = {decision.knowledge_unit_id: decision for decision, _ in rows}
    relation_by_unit: dict[str, list[dict]] = {}
    for relation in relationships:
        if relation.from_unit_id in units:
            owner_id, related_id = relation.from_unit_id, relation.to_unit_id
        else:
            owner_id, related_id = relation.to_unit_id, relation.from_unit_id
        related_decision = decision_by_unit.get(related_id)
        related_unit = related_units.get(related_id)
        relation_by_unit.setdefault(owner_id, []).append({
            "relation": relation.relation_type,
            "related_decision": (
                related_decision.decision_text if related_decision
                else (related_unit.title or related_unit.content[:240] if related_unit else "Related memory")
            ),
            "explanation": relation.explanation,
        })

    result = []
    for decision, unit in rows:
        if unit.source_meeting_id and unit.source_meeting_id in meetings:
            source_type = "meeting"
            source_id = unit.source_meeting_id
            source_title = meetings[source_id].title or "Untitled meeting"
        elif unit.source_document_id and unit.source_document_id in documents:
            source_type = "document"
            source_id = unit.source_document_id
            source_title = documents[source_id].filename
        else:
            source_type = "memory"
            source_id = unit.id
            source_title = unit.title or "ECHO memory"

        result.append({
            "id": decision.id,
            "decision": decision.decision_text,
            "rationale": decision.rationale or [],
            "alternatives": decision.alternatives or [],
            "assumptions": decision.assumptions or [],
            "owner": decision.owner_name,
            "status": decision.status,
            "decided_at": decision.decided_at,
            "created_at": unit.created_at,
            "source": unit.source_excerpt or unit.content,
            "source_type": source_type,
            "source_id": source_id,
            "source_title": source_title,
            "confidence": unit.confidence,
            "relationships": relation_by_unit.get(unit.id, []),
        })
    return result


@app.get("/api/memory/timeline")
async def get_memory_timeline(
    limit: int = Query(default=150, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    """Return a chronological, source-linked view of meetings and memory."""
    meetings = list((await db.scalars(
        select(Meeting).order_by(desc(Meeting.started_at)).limit(limit)
    )).all())
    documents = list((await db.scalars(
        select(Document).order_by(desc(Document.created_at)).limit(limit)
    )).all())
    units = list((await db.scalars(
        select(KnowledgeUnit).order_by(desc(KnowledgeUnit.created_at)).limit(limit * 2)
    )).all())
    decision_rows = (await db.execute(
        select(Decision, KnowledgeUnit)
        .join(KnowledgeUnit, Decision.knowledge_unit_id == KnowledgeUnit.id)
        .order_by(desc(Decision.decided_at), desc(KnowledgeUnit.created_at))
        .limit(limit)
    )).all()

    meeting_ids = {meeting.id for meeting in meetings}
    document_ids = {document.id for document in documents}
    source_meeting_ids = {unit.source_meeting_id for unit in units if unit.source_meeting_id}
    source_document_ids = {unit.source_document_id for unit in units if unit.source_document_id}
    source_meeting_ids.update(unit.source_meeting_id for _, unit in decision_rows if unit.source_meeting_id)
    source_document_ids.update(unit.source_document_id for _, unit in decision_rows if unit.source_document_id)
    all_meeting_ids = meeting_ids | source_meeting_ids
    meeting_map = {meeting.id: meeting for meeting in meetings}
    document_map = {document.id: document for document in documents}
    if source_meeting_ids - meeting_map.keys():
        meeting_map.update({
            meeting.id: meeting for meeting in (await db.scalars(
                select(Meeting).where(Meeting.id.in_(source_meeting_ids - meeting_map.keys()))
            )).all()
        })
    if source_document_ids - document_map.keys():
        document_map.update({
            document.id: document for document in (await db.scalars(
                select(Document).where(Document.id.in_(source_document_ids - document_map.keys()))
            )).all()
        })

    events: list[dict] = []
    for meeting in meetings:
        events.append({
            "id": meeting.id,
            "type": "meeting",
            "title": meeting.title or "Untitled meeting",
            "content": meeting.summary or (meeting.transcript_text or "Meeting captured by ECHO.")[:700],
            "status": meeting.status,
            "event_at": meeting.started_at,
            "ingested_at": meeting.started_at,
            "source_type": "meeting",
            "source_id": meeting.id,
            "source_title": meeting.title or "Untitled meeting",
            "confidence": None,
        })
    for document in documents:
        events.append({
            "id": document.id,
            "type": "document",
            "title": document.filename,
            "content": (document.extracted_text or "Document indexed by ECHO.")[:700],
            "status": document.status,
            "event_at": document.created_at,
            "ingested_at": document.created_at,
            "source_type": "document",
            "source_id": document.id,
            "source_title": document.filename,
            "confidence": None,
        })

    for unit in units:
        # Decision units are represented by the richer decision record below.
        if unit.unit_type == "decision":
            continue
        meeting = meeting_map.get(unit.source_meeting_id)
        document = document_map.get(unit.source_document_id)
        source_type = "meeting" if meeting else "document" if document else "memory"
        source_id = meeting.id if meeting else document.id if document else unit.id
        source_title = meeting.title if meeting else document.filename if document else unit.title or "ECHO memory"
        events.append({
            "id": unit.id,
            "type": "knowledge",
            "title": unit.title or unit.unit_type.replace("_", " ").title(),
            "content": (unit.source_excerpt or unit.content)[:700],
            "status": unit.status,
            "event_at": unit.valid_from or unit.created_at,
            "ingested_at": unit.created_at,
            "source_type": source_type,
            "source_id": source_id,
            "source_title": source_title or "Untitled source",
            "confidence": unit.confidence,
        })
    for decision, unit in decision_rows:
        meeting = meeting_map.get(unit.source_meeting_id)
        document = document_map.get(unit.source_document_id)
        source_type = "meeting" if meeting else "document" if document else "memory"
        source_id = meeting.id if meeting else document.id if document else unit.id
        source_title = meeting.title if meeting else document.filename if document else unit.title or "ECHO memory"
        events.append({
            "id": decision.id,
            "type": "decision",
            "title": decision.decision_text,
            "content": (unit.source_excerpt or unit.content)[:700],
            "status": decision.status,
            "event_at": decision.decided_at or unit.created_at,
            "ingested_at": unit.created_at,
            "source_type": source_type,
            "source_id": source_id,
            "source_title": source_title or "Untitled source",
            "confidence": unit.confidence,
        })

    action_query = select(ActionItem)
    if all_meeting_ids:
        linked_unit_ids = {unit.id for unit in units if unit.source_meeting_id in all_meeting_ids}
        action_conditions = [ActionItem.meeting_id.in_(all_meeting_ids)]
        if linked_unit_ids:
            action_conditions.append(ActionItem.knowledge_unit_id.in_(linked_unit_ids))
        action_query = action_query.where(action_conditions[0] | action_conditions[-1])
    else:
        action_query = action_query.where(ActionItem.meeting_id.is_not(None))
    action_query = action_query.order_by(ActionItem.due_at).limit(limit)
    actions = (await db.scalars(action_query)).all()
    for action in actions:
        meeting = meeting_map.get(action.meeting_id)
        unit = next((item for item in units if item.id == action.knowledge_unit_id), None)
        meeting = meeting or (meeting_map.get(unit.source_meeting_id) if unit and unit.source_meeting_id else None)
        events.append({
            "id": action.id,
            "type": "action",
            "title": action.description,
            "content": f"Owner: {action.owner_name or 'Unassigned'}",
            "status": action.status,
            "event_at": action.due_at,
            "ingested_at": None,
            "source_type": "meeting" if meeting else "memory",
            "source_id": meeting.id if meeting else action.knowledge_unit_id,
            "source_title": meeting.title if meeting else "Meeting action item",
            "confidence": None,
        })

    events.sort(key=lambda event: event["event_at"].isoformat() if event["event_at"] else "", reverse=True)
    return events[:limit]


@app.get("/api/meetings/{meeting_id}", response_model=MeetingOut)
async def get_meeting(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
):
    meeting = await db.get(Meeting, meeting_id)

    if not meeting:
        raise HTTPException(
            status_code=404,
            detail="Meeting not found",
        )

    return meeting


@app.get("/api/meetings/{meeting_id}/memory")
async def get_meeting_memory(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Return a meeting's source-linked decisions and chronological memory."""
    meeting = await db.get(Meeting, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=404, detail="Meeting not found")

    units = list((await db.scalars(
        select(KnowledgeUnit)
        .where(KnowledgeUnit.source_meeting_id == meeting_id)
        .order_by(desc(KnowledgeUnit.created_at))
        .limit(200)
    )).all())
    decision_rows = (await db.execute(
        select(Decision, KnowledgeUnit)
        .join(KnowledgeUnit, Decision.knowledge_unit_id == KnowledgeUnit.id)
        .where(KnowledgeUnit.source_meeting_id == meeting_id)
        .order_by(desc(Decision.decided_at), desc(KnowledgeUnit.created_at))
    )).all()
    decisions = []
    timeline = [{
        "id": meeting.id,
        "type": "meeting",
        "title": meeting.title,
        "content": meeting.summary or "Meeting transcript captured by ECHO.",
        "status": meeting.status,
        "event_at": meeting.started_at,
        "ingested_at": meeting.started_at,
        "source_type": "meeting",
        "source_id": meeting.id,
        "source_title": meeting.title,
    }]

    for unit in units:
        if unit.unit_type == "decision":
            continue
        timeline.append({
            "id": unit.id,
            "type": "knowledge",
            "title": unit.title or "Meeting memory",
            "content": unit.content,
            "status": unit.status,
            "event_at": unit.valid_from or unit.created_at,
            "ingested_at": unit.created_at,
            "source_type": "meeting",
            "source_id": meeting.id,
            "source_title": meeting.title,
        })

    for decision, unit in decision_rows:
        decisions.append({
            "id": decision.id,
            "decision": decision.decision_text,
            "rationale": decision.rationale or [],
            "alternatives": decision.alternatives or [],
            "assumptions": decision.assumptions or [],
            "owner": decision.owner_name,
            "status": decision.status,
            "decided_at": decision.decided_at,
            "created_at": unit.created_at,
            "source": unit.source_excerpt or unit.content,
            "source_type": "meeting",
            "source_id": meeting.id,
            "source_title": meeting.title,
            "confidence": unit.confidence,
        })
        timeline.append({
            "id": decision.id,
            "type": "decision",
            "title": decision.decision_text,
            "content": unit.source_excerpt or unit.content,
            "status": decision.status,
            "event_at": decision.decided_at or unit.created_at,
            "ingested_at": unit.created_at,
            "source_type": "meeting",
            "source_id": meeting.id,
            "source_title": meeting.title,
        })

    actions = list((await db.scalars(
        select(ActionItem)
        .where(ActionItem.meeting_id == meeting_id)
        .order_by(ActionItem.due_at)
        .limit(100)
    )).all())
    for action in actions:
        timeline.append({
            "id": action.id,
            "type": "action",
            "title": action.description,
            "content": f"Owner: {action.owner_name or 'Unassigned'}",
            "status": action.status,
            "event_at": action.due_at,
            "ingested_at": None,
            "source_type": "meeting",
            "source_id": meeting.id,
            "source_title": meeting.title,
        })

    timeline.sort(
        key=lambda item: item["event_at"].isoformat() if item["event_at"] else "",
        reverse=True,
    )
    return {
        "meeting": {
            "id": meeting.id,
            "title": meeting.title,
            "status": meeting.status,
            "started_at": meeting.started_at,
            "ended_at": meeting.ended_at,
        },
        "decisions": decisions,
        "actions": [{
            "id": action.id,
            "description": action.description,
            "owner": action.owner_name,
            "due_at": action.due_at,
            "status": action.status,
        } for action in actions],
        "timeline": timeline,
    }


@app.post("/api/meetings/{meeting_id}/finish", response_model=MeetingOut)
async def finish_meeting(
    meeting_id: str,
    db: AsyncSession = Depends(get_db),
):
    meeting = await db.get(Meeting, meeting_id)

    if not meeting:
        raise HTTPException(
            status_code=404,
            detail="Meeting not found",
        )

    if meeting.status != "completed":
        # Rebuild the transcript from saved final segments before completion.
        segments = (
            await db.scalars(
                select(TranscriptSegment)
                .where(TranscriptSegment.meeting_id == meeting_id)
                .where(TranscriptSegment.is_final.is_(True))
                .order_by(TranscriptSegment.created_at)
            )
        ).all()

        meeting.transcript_text = " ".join(
            segment.text.strip()
            for segment in segments
            if segment.text.strip()
        ).strip()

        meeting.status = "completed"
        meeting.ended_at = datetime.now(timezone.utc)

        await db.commit()
        await db.refresh(meeting)

    return meeting


@app.websocket("/ws/transcribe")
async def transcribe_socket(websocket: WebSocket):
    await websocket.accept()

    meeting_id = websocket.query_params.get("meeting_id")

    api_key = settings.deepgram_api_key.strip()

    if not api_key:
        await websocket.send_json({
            "type": "error",
            "message": "DEEPGRAM_API_KEY is not configured on the server.",
        })
        await websocket.close(code=1011)
        return

    params = {
        "model": "nova-3",
        "encoding": "linear16",
        "sample_rate": "16000",
        "channels": "1",
        "interim_results": "true",
        "smart_format": "true",
        "endpointing": "300",
        "utterance_end_ms": "1000",
        "vad_events": "true",
    }

    url = "wss://api.deepgram.com/v1/listen?" + urlencode(params)

    try:
        async with websockets.connect(
            url,
            additional_headers={
                "Authorization": f"Token {api_key}",
            },
            open_timeout=30,
            close_timeout=5,
            ping_interval=20,
            ping_timeout=20,
            max_size=8 * 1024 * 1024,
        ) as deepgram:

            await websocket.send_json({
                "type": "connected",
                "provider": "deepgram",
            })

            async def save_final_transcript(data):
                alternatives = (
                    data.get("channel", {})
                    .get("alternatives", [])
                )

                transcript = (
                    alternatives[0].get("transcript", "").strip()
                    if alternatives
                    else ""
                )

                if not transcript:
                    return

                is_final = bool(data.get("is_final"))

                await websocket.send_json({
                    "type": "transcript",
                    "text": transcript,
                    "is_final": is_final,
                    "speech_final": bool(data.get("speech_final")),
                    "start": data.get("start"),
                    "duration": data.get("duration"),
                })

                if not is_final or not meeting_id:
                    return

                async with SessionLocal() as db:
                    meeting = await db.get(Meeting, meeting_id)

                    if not meeting or meeting.status != "recording":
                        return

                    segment = TranscriptSegment(
                        meeting_id=meeting_id,
                        text=transcript,
                        start_seconds=data.get("start"),
                        duration_seconds=data.get("duration"),
                        is_final=True,
                    )

                    db.add(segment)

                    existing_text = meeting.transcript_text.strip()
                    meeting.transcript_text = (
                        f"{existing_text} {transcript}".strip()
                    )

                    await db.commit()

            async def send_audio():
                while True:
                    message = await websocket.receive()

                    if message["type"] == "websocket.disconnect":
                        break

                    audio_bytes = message.get("bytes")

                    if audio_bytes:
                        await deepgram.send(audio_bytes)

                    text_message = message.get("text")

                    if text_message:
                        try:
                            control = json.loads(text_message)
                        except json.JSONDecodeError:
                            continue

                        if control.get("type") == "close":
                            # Request Deepgram to flush its final results.
                            await deepgram.send(
                                json.dumps({"type": "CloseStream"})
                            )
                            break

            async def receive_transcripts():
                async for raw in deepgram:
                    try:
                        data = json.loads(raw)
                    except json.JSONDecodeError:
                        continue

                    message_type = data.get("type")

                    if message_type == "Results":
                        await save_final_transcript(data)

                    elif message_type == "Error":
                        description = (
                            data.get("description")
                            or data.get("message")
                            or "Deepgram transcription error"
                        )

                        await websocket.send_json({
                            "type": "error",
                            "message": description,
                        })

                    elif message_type == "Metadata":
                        await websocket.send_json({
                            "type": "metadata",
                            "request_id": data.get("request_id"),
                        })

            sender = asyncio.create_task(send_audio())
            receiver = asyncio.create_task(receive_transcripts())

            done, pending = await asyncio.wait(
                {sender, receiver},
                return_when=asyncio.FIRST_COMPLETED,
            )

            if sender in done:
                sender_error = sender.exception()

                if sender_error:
                    raise sender_error

                # Do not immediately cancel the receiver. Deepgram may still
                # be sending final transcript results after CloseStream.
                try:
                    await asyncio.wait_for(receiver, timeout=8)
                except asyncio.TimeoutError:
                    receiver.cancel()
                    await asyncio.gather(
                        receiver,
                        return_exceptions=True,
                    )

            else:
                # Deepgram closed first; stop waiting for browser audio.
                sender.cancel()
                await asyncio.gather(
                    sender,
                    return_exceptions=True,
                )

                receiver_error = receiver.exception()

                if receiver_error:
                    raise receiver_error

            for task in pending:
                if not task.done():
                    task.cancel()

            await asyncio.gather(
                *pending,
                return_exceptions=True,
            )

    except WebSocketDisconnect:
        pass

    except Exception as exc:
        error_message = str(exc)
        print(f"[ECHO] Deepgram transcription error: {error_message}")

        try:
            await websocket.send_json({
                "type": "error",
                "message": "The transcription provider connection failed. Check the server logs.",
            })
        except Exception:
            pass

    finally:
        try:
            await websocket.close()
        except Exception:
            pass
