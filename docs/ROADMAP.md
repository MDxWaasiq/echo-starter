# ECHO roadmap

## Milestone 1 — starter foundation (this repository)
- Electron floating widget and dashboard shell
- Optional global Ctrl+Space key-down/key-up
- Drag/drop PDF, DOCX, TXT and MD ingestion
- Local SQLite persistence and PostgreSQL schema
- Opt-in microphone + Windows loopback meeting capture
- Deepgram live transcript streaming and persistence
- Basic lexical search over documents/transcripts

## Milestone 2 — actual organizational memory
- Structured extraction: decision, event, issue, solution, action, assumption
- Source spans and document/meeting provenance
- Decision Ledger with owner, rationale, alternatives and assumptions
- Relationship detection: duplicate, extends, supersedes, contradicts
- Temporal history: never overwrite prior facts/decisions

## Milestone 3 — memory intelligence
- Hybrid retrieval (Postgres full text + pgvector)
- Citation-grounded answers and abstention
- Applicability Proof Engine
- Déjà Vu / proactive recall
- Meeting Memory Diff and post-meeting action items
- Live Memory Whisperer with rate limiting and evidence confidence

## Milestone 4 — integrations and production readiness
- GitHub OAuth/webhooks
- Google Drive OAuth and incremental sync
- Slack events and search scopes
- User authentication, organization isolation and access control
- Audit/deletion/retention workflows
- Cloud deployment and reproducible evaluation
