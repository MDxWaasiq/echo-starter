# ● ECHO
### The Memory Layer for Organizations

<p align="center">
  <strong>Capture once. Understand deeply. Remember intelligently.</strong>
</p>

<p align="center">
  An AI-powered organizational memory system that transforms scattered conversations, documents, and decisions into connected, searchable, and continuously evolving knowledge.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows-0078D4?style=flat-square&logo=windows&logoColor=white" alt="Windows"/>
  <img src="https://img.shields.io/badge/Desktop-Electron-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron"/>
  <img src="https://img.shields.io/badge/Frontend-React-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React"/>
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI"/>
  <img src="https://img.shields.io/badge/AI-Intelligence-8B5CF6?style=flat-square" alt="AI"/>
  <img src="https://img.shields.io/badge/Status-Active%20Development-orange?style=flat-square" alt="Development status"/>
</p>

---

## 01. The Problem

Organizations generate enormous amounts of knowledge every day.

It lives in meeting recordings, conversations, documents, emails, project discussions, and individual employees' experiences.

But this knowledge is fragmented.

- Important decisions disappear inside meeting transcripts.
- Employees repeatedly ask questions that have already been answered.
- Context gets lost when people move between projects or teams.
- Existing search tools retrieve documents but rarely understand how information connects.
- Previous decisions become outdated, yet their original versions continue circulating.
- Valuable organizational knowledge often leaves when an employee leaves.

**The real problem isn't a lack of information. It's the inability to preserve, connect, understand, and reuse it.**

## 02. Our Solution

ECHO is an AI-powered organizational memory layer designed to give organizations a persistent, evolving understanding of their knowledge.

Instead of forcing people to organize everything manually, ECHO captures information through natural interactions and progressively transforms it into structured organizational memory.

It doesn't just store what happened.

It aims to understand:

- What was discussed?
- What decisions were made?
- What changed?
- What information is connected?
- What is still relevant?
- Who needs to know?
- Why does a particular piece of knowledge matter now?

ECHO moves organizational knowledge from passive storage to contextual intelligence.

> **ECHO doesn't just help organizations remember what happened. It helps them understand what matters now.**

## 03. How ECHO Works

ECHO follows a continuous knowledge lifecycle.

```text
       CAPTURE
          |
          v
  Documents & Meetings
          |
          v
       PROCESS
          |
          v
  Extract Context & Meaning
          |
          v
        CONNECT
          |
          v
  Link Related Knowledge
          |
          v
        REMEMBER
          |
          v
  Build Organizational Memory
          |
          v
         RECALL
          |
          v
  Retrieve Relevant Knowledge
          |
          v
       TAKE ACTION
```

The goal is to make organizational knowledge accessible at the exact moment it becomes useful.

## 04. Key Features

### 1. Zero-Friction Knowledge Capture

A lightweight, always-on-top desktop companion makes capturing information part of the user's normal workflow.

- Floating desktop widget.
- Drag-and-drop document ingestion.
- Voice-based interaction.
- Meeting capture with explicit user consent.
- Separate full application dashboard.

Supported document formats:

- PDF
- DOCX
- TXT
- Markdown

### 2. Voice-First Interaction

Interact with ECHO without constantly switching applications.

- Push-to-talk interaction.
- Global keyboard shortcut integration.
- Real-time speech transcription.
- On-screen voice interaction fallback.

The next implementation priority is testing the global `Ctrl + Shift + Space` shortcut before moving to the translucent live meeting overlay.

### 3. Intelligent Meeting Capture

ECHO can capture meeting audio through the microphone and Windows system playback audio.

- Explicit Start Meeting and Stop Meeting controls.
- Microphone capture.
- Windows loopback audio capture.
- Live transcription through Deepgram.
- Interim and final transcript segments.
- Saved meeting records and transcripts.

Meeting capture is always initiated explicitly by the user.

### 4. Organizational Memory Timeline

A chronological view of organizational knowledge.

The planned timeline connects:

- Meetings and discussions.
- Important decisions.
- Documents and their sources.
- Events and their dates.
- Relationships between memories.
- Changes in organizational knowledge.

It distinguishes when something actually happened from when ECHO captured or ingested it.

### 5. Memory Diff Engine

One of ECHO's central intelligence capabilities.

Traditional search retrieves information. ECHO aims to understand how new information relates to what is already known.

Each new memory can be classified through relationships such as:

| Relationship | Meaning |
|---|---|
| `NEW` | Previously unknown information |
| `EXTENDS` | Adds information to an existing memory |
| `SUPERSEDES` | Replaces an earlier understanding |
| `CONTRADICTS` | Conflicts with existing information |
| `DUPLICATE` | Repeats information already captured |

This creates a continuously evolving knowledge base instead of an unorganized collection of documents.

### 6. Live Memory Whisperer

A contextual intelligence layer designed to surface useful information while users work or participate in meetings.

For example:

Imagine a team discussing a project deadline.

ECHO could surface:

- A previous discussion about the same deadline.
- A decision made during an earlier meeting.
- A related document.
- A conflicting update.
- The source supporting the retrieved information.

The intention is to provide useful context without interrupting the user's workflow.

### 7. Applicability Proof Engine

ECHO is designed to go beyond finding information that looks relevant.

It aims to establish why a retrieved memory applies to the current situation.

Rather than simply presenting a similar document, the system should explain:

- What the retrieved information says.
- Which sources support it.
- How it relates to the current discussion.
- Whether it has been updated or superseded.
- Why it is applicable.

**The objective is not just intelligent retrieval. It is trustworthy contextual recall.**

---

## 05. What Makes ECHO Different?

| Traditional tools | ECHO's intended approach |
|---|---|
| Store documents | Build connected organizational memory |
| Search keywords | Retrieve contextual knowledge |
| Save meeting transcripts | Understand decisions and changes |
| Return similar results | Establish applicability and evidence |
| Treat information independently | Connect related memories |
| Preserve static records | Track how knowledge evolves |
| Require manual searching | Proactively surface useful context |

### Our Core Differentiator

**Memory Diff + Applicability Proof**

These two capabilities form the foundation of ECHO's intended intelligence layer.

Memory Diff understands how knowledge changes.

Applicability Proof explains why existing knowledge matters in a new situation.

Together, they aim to turn organizational memory into an active intelligence system.

---

## 06. Technology Stack

| Layer | Technology |
|---|---|
| Desktop application | Electron |
| Frontend | React |
| Frontend tooling | Vite |
| Backend | Python, FastAPI |
| Desktop integration | Electron APIs |
| Global keyboard input | uiohook-napi |
| Speech transcription | Deepgram |
| Audio processing | Web Audio API |
| Local database | SQLite |
| Production database foundation | PostgreSQL |
| Vector search foundation | pgvector |
| Document processing | Python extraction pipeline |
| Real-time communication | WebSockets |

### Architecture Overview

```text
+--------------------------------------+
|          ECHO DESKTOP APP            |
|                                      |
|   Floating Widget  <--> Dashboard    |
|         |                 |          |
|         +--------+--------+          |
|                  |                   |
|          Electron + React            |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|             FASTAPI                  |
|                                      |
|  Document Ingestion                  |
|  Meeting Management                  |
|  Search                              |
|  Transcription WebSocket             |
+------------------+-------------------+
                   |
          +--------+--------+
          |                 |
          v                 v
+------------------+  +----------------+
|   LOCAL STORAGE  |  |   DEEPGRAM     |
|                  |  |                |
| SQLite Database  |  | Live Speech    |
| Uploaded Files   |  | Transcription  |
| Meeting Records  |  |                |
+------------------+  +----------------+
          |
          v
+--------------------------------------+
|       FUTURE MEMORY INTELLIGENCE     |
|                                      |
| Structured Knowledge Extraction     |
| Decision Ledger                     |
| Memory Diff Engine                  |
| Hybrid Retrieval                    |
| Applicability Proof                 |
| Live Memory Whisperer               |
+--------------------------------------+
```

---

## 07. Project Structure

```text
echo-starter/
│
├── apps/
│   └── desktop/
│       └── Electron + React application
│
├── services/
│   └── api/
│       ├── echo_api/
│       │   └── FastAPI application
│       └── requirements.txt
│
├── db/
│   └── schema.sql
│
├── docs/
│   ├── Architecture documentation
│   ├── Privacy documentation
│   └── Third-party disclosures
│
├── scripts/
│   ├── setup.ps1
│   └── run-echo.ps1
│
├── data/
│   ├── echo.db
│   └── uploads/
│
├── .env.example
├── .gitignore
├── package.json
├── Dockerfile
└── README.md
```

---

## 08. Getting Started

### Prerequisites

Make sure the following are installed:

- Windows 11
- Node.js 22 LTS or newer
- Python 3.10 or newer
- npm
- Deepgram API key

PostgreSQL/Supabase is optional for local development.

### 1. Clone the Repository

```bash
git clone https://github.com/MDxWaasiq/echo-starter.git
cd echo-starter
```

### 2. Configure Environment Variables

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure:

```env
DEEPGRAM_API_KEY=your_deepgram_api_key

DATABASE_URL=sqlite+aiosqlite:///./data/echo.db

GEMINI_API_KEY=
OPENAI_API_KEY=

MAX_UPLOAD_MB=25
```

The Deepgram API key is required for live transcription.

Gemini and OpenAI keys are optional placeholders for future milestones and are not required by the current starter.

**Never commit your real `.env` file or expose API keys in frontend code.**

### 3. Set Up the Backend

Create and activate a Python virtual environment:

```powershell
py -3 -m venv .venv

.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
python -m pip install --upgrade pip

pip install -r services\api\requirements.txt
```

Start the backend:

```powershell
uvicorn echo_api.main:app --app-dir services/api --host 127.0.0.1 --port 8000 --reload
```

The backend will be available at:

- API: http://127.0.0.1:8000
- Health check: http://127.0.0.1:8000/health
- API documentation: http://127.0.0.1:8000/docs

### 4. Set Up the Desktop Application

Open another terminal:

```powershell
cd apps/desktop
npm install
npm run dev
```

The floating ECHO widget should launch.

Use the Open ECHO app action to access the full dashboard.

### 5. Quick Setup Alternative

From the repository root, you can also use:

```powershell
Set-ExecutionPolicy -Scope Process Bypass

.\scripts\setup.ps1
```

After configuration, the launcher script can start the backend and desktop application:

```powershell
.\scripts\run-echo.ps1
```

---

## 09. API Reference

The current starter exposes the following API operations.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Backend health check |
| POST | `/api/ingest` | Upload and index documents |
| GET | `/api/search?q=...` | Search ingested text and transcripts |
| POST | `/api/meetings` | Create a meeting record |
| GET | `/api/meetings` | List recent meetings |
| GET | `/api/meetings/{id}` | Retrieve meeting details and transcript |
| POST | `/api/meetings/{id}/finish` | Finalize meeting capture |
| WS | `/ws/transcribe?meeting_id=...` | Stream audio for transcription |

For interactive API testing, visit:

`http://127.0.0.1:8000/docs`

---

## 10. Database Architecture

ECHO currently supports SQLite for local development.

The repository also includes an initial PostgreSQL schema designed to support the larger organizational memory model.

### Local Development

SQLite is created automatically at:

```text
data/echo.db
```

### PostgreSQL / Supabase

The initial PostgreSQL schema is available at:

```text
db/schema.sql
```

For PostgreSQL/Supabase:

1. Create a database.
2. Enable the `pgvector` extension.
3. Execute `db/schema.sql`.
4. Configure `DATABASE_URL` in `.env`.

Example:

```env
DATABASE_URL=postgresql+asyncpg://USER:PASSWORD@HOST:5432/postgres
```

Never commit database credentials.

---

## 11. Development Roadmap

ECHO is being developed incrementally, with a focus on building a reliable foundation before introducing more advanced intelligence.

### Phase 1 — Desktop Foundation

- [x] Electron desktop application
- [x] Floating widget
- [x] Full dashboard
- [x] FastAPI backend
- [x] Document ingestion
- [x] Basic searchable index
- [x] Meeting records
- [x] Deepgram live transcription
- [x] Initial relational database schema

### Phase 2 — Interaction & Knowledge Processing

- [ ] Verify global `Ctrl + Shift + Space` push-to-talk workflow
- [ ] Build translucent live meeting overlay
- [ ] Extract structured knowledge units
- [ ] Identify decisions and action items
- [ ] Build Decision Ledger
- [ ] Improve document and transcript processing

### Phase 3 — Organizational Memory Intelligence

- [ ] Hybrid retrieval using PostgreSQL full-text search and pgvector
- [ ] Source-grounded AI answers
- [ ] Memory relationship detection
- [ ] Memory Diff Engine
- [ ] Knowledge timeline
- [ ] Post-meeting summaries

### Phase 4 — Proactive Intelligence

- [ ] Live Memory Whisperer
- [ ] Applicability Proof Engine
- [ ] Evidence-backed contextual suggestions
- [ ] Contextual memory notifications

### Phase 5 — Organizational Integration

- [ ] Google Drive integration
- [ ] GitHub integration
- [ ] OAuth authentication
- [ ] Webhooks and incremental synchronization
- [ ] Role-based permissions
- [ ] Audit logs
- [ ] Reproducible evaluation
- [ ] Production deployment

*Roadmap items represent planned work, not necessarily available functionality.*

---

## 12. Privacy & Security

Organizational information can be sensitive. ECHO is designed with explicit capture controls and a privacy-conscious architecture.

Current safeguards:

- Meeting recording requires explicit user action.
- A recording notice is presented before capture.
- Users can stop recording.
- The video track used to obtain Windows system audio is stopped immediately and is not uploaded.
- Deepgram receives audio for transcription.
- API keys remain on the backend.
- Local development data is stored separately from source code.

### Current Security Limitations

The starter is not yet production-ready for confidential organizational data.

It does not yet implement:

- User authentication.
- Multi-tenant isolation.
- Source-level permission mirroring.
- Production encryption-at-rest configuration.
- Production audit enforcement.

Before using real organizational data, these controls must be implemented and tested.

Always obtain participant consent and follow applicable recording laws and organizational policies.

---

## 13. Current Limitations

ECHO is an actively developed prototype.

The current implementation provides the desktop foundation, document ingestion, basic lexical search, meeting records, and live transcription.

Advanced knowledge extraction, Memory Diff, contextual AI retrieval, integrations, and the Applicability Proof Engine are planned capabilities.

Document uploads currently support PDF, DOCX, TXT, and Markdown with a default 25 MB limit.

The current search implementation is lexical rather than full semantic retrieval.

System audio capture depends on Windows audio capture support and the selected playback device.

These distinctions are intentional: the project documents what exists today while making its future direction clear.

---

## 14. Vision

The long-term vision of ECHO is to become an organization's persistent memory layer.

Imagine joining a project halfway through its lifecycle.

Instead of asking ten people for context, searching through hundreds of documents, or reconstructing decisions from old conversations, you could ask ECHO.

It would help you understand:

- What happened before you joined.
- Why particular decisions were made.
- Which decisions are still valid.
- What has changed since then.
- Which people and documents are connected.
- What you should know before taking action.

Knowledge should not disappear into forgotten conversations or disconnected files.

It should remain accessible, connected, and useful.

**ECHO — Because organizations should never have to forget what they have already learned.**

---

## 15. Built For

**TRIVORA Hackathon — Project ECHO**

Repository: [MDxWaasiq/echo-starter](https://github.com/MDxWaasiq/echo-starter)

Built with the vision of making organizational knowledge persistent, connected, and intelligent.

---

## 16. Third-Party Acknowledgements

ECHO uses open-source frameworks and external services as part of its development.

Refer to [`docs/THIRD_PARTY.md`](docs/THIRD_PARTY.md) for the project's third-party disclosures.

