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
  <img src="https://img.shields.io/badge/AI-AdaptionLabs-8B5CF6?style=flat-square" alt="AdaptionLabs"/>
  <img src="https://img.shields.io/badge/Database-Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase"/>
  <img src="https://img.shields.io/badge/Deployment-Railway-7B61FF?style=flat-square&logo=railway&logoColor=white" alt="Railway"/>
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

---

## 03. SharedMemory — The Intelligence Behind ECHO

### Your Agents Don't Just Remember. They Understand What Changed.

Most AI systems retrieve information from a collection of documents.

ECHO takes a different approach: it aims to maintain a shared, continuously evolving understanding of organizational knowledge.

Introducing **SharedMemory**, ECHO's flagship innovation.

SharedMemory is designed to connect information across documents, meetings, decisions and AI interactions, allowing organizational knowledge to evolve without losing its history.

### The Problem with Traditional AI Memory

Imagine an organization that makes an important project decision in January.

In March, a meeting changes that decision.

In traditional document-based systems, both versions may continue to exist independently. An AI assistant might retrieve the older information without understanding that it has been superseded.

ECHO aims to solve this problem.

### How SharedMemory Works

1. **Capture:** Ingest information from organizational documents and meeting conversations.
2. **Extract:** Identify decisions, entities, events, relationships and supporting evidence.
3. **Connect:** Associate new information with relevant existing memories.
4. **Compare:** Detect whether information is new, extends an existing decision, supersedes it, contradicts it or duplicates it.
5. **Preserve:** Maintain the historical record rather than silently overwriting previous knowledge.
6. **Recall:** Retrieve the latest understanding alongside relevant historical context.
7. **Verify:** Present supporting evidence and explain why the information is relevant.

### Example: A Decision That Evolves

| January — Original decision | March — Updated decision |
|---|---|
| Launch planned for April | Launch postponed to June |
| Original project timeline | Updated project timeline |
| Original meeting record | New meeting record |

When asked:

**"Why was the project launch postponed?"**

ECHO should:

- Retrieve the original April launch decision.
- Identify the March meeting that introduced the change.
- Connect the two decisions.
- Explain the reason using the new meeting's evidence.
- Preserve the original decision for historical reference.

The result is not simply a search response. It is an explanation of how organizational knowledge evolved.

### SharedMemory and Multi-Agent Intelligence

SharedMemory is also designed to provide a common knowledge foundation for multiple specialized AI agents.

Rather than each agent maintaining isolated context, agents can work from a shared organizational memory.

Potential specialized agents include:

| Agent | Responsibility |
|---|---|
| Meeting Agent | Extract decisions, action items and important discussions |
| Knowledge Agent | Process documents and identify relationships |
| Memory Agent | Maintain historical knowledge and detect changes |
| Research Agent | Retrieve relevant organizational information |
| Verification Agent | Check source evidence and contextual applicability |

This architecture aims to reduce fragmented AI context and enable more consistent collaboration between specialized agents.

### The Key Innovation

**Traditional AI retrieves what an organization knows. SharedMemory aims to understand how that knowledge changes over time.**

By combining memory evolution, historical preservation, contextual retrieval and source-grounded verification, ECHO moves toward a new approach to organizational intelligence.

---

## 04. How ECHO Works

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
             VERIFY
                |
                v
       Source-Grounded Answers
                |
                v
            TAKE ACTION
```

The goal is to make organizational knowledge accessible at the exact moment it becomes useful.

---

## 05. Key Features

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

The next implementation priority is testing the global `Ctrl + Shift + Space` shortcut before proceeding to the translucent live meeting overlay.

### 3. Intelligent Meeting Capture

ECHO supports a meeting capture workflow designed to preserve important conversations.

- Explicit Start Meeting and Stop Meeting controls.
- Microphone capture.
- Windows loopback audio capture.
- Live transcription through Deepgram.
- Interim and final transcript segments.
- Saved meeting records and transcripts.

Meeting capture is initiated explicitly by the user.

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

## 06. What Makes ECHO Different?

| Traditional AI tools | ECHO's intended approach |
|---|---|
| Store documents | Build connected organizational memory |
| Search keywords | Retrieve contextual knowledge |
| Save meeting transcripts | Understand decisions and changes |
| Return similar results | Establish applicability and evidence |
| Treat information independently | Connect related memories |
| Preserve static records | Track how knowledge evolves |
| Require manual searching | Proactively surface useful context |
| Maintain isolated agent context | Shared organizational memory across agents |

### Our Core Differentiator

**SharedMemory + Memory Diff + Applicability Proof**

These capabilities form the foundation of ECHO's intended intelligence layer.

- SharedMemory connects knowledge.
- Memory Diff understands how knowledge changes.
- Applicability Proof explains why existing knowledge matters in a new situation.

Together, they aim to turn organizational memory into an active intelligence system.

---

## 07. AI Intelligence Layer

ECHO integrates **AdaptionLabs** as its configured AI model provider, using the `qwen3.5-397b` model.

The AI intelligence layer is designed to power the understanding and reasoning capabilities behind ECHO's organizational memory.

### AI Model Configuration

| Component | Technology |
|---|---|
| AI provider | AdaptionLabs |
| Configured model | `qwen3.5-397b` |
| Model authentication | AdaptionLabs API Key |
| Speech recognition | Deepgram |
| Backend orchestration | Python + FastAPI |

### Role of the AI Model

The configured model is intended to support:

- Understanding natural-language questions.
- Extracting structured information from documents.
- Identifying important decisions and project context.
- Understanding relationships between information.
- Supporting contextual organizational knowledge retrieval.
- Generating explanations grounded in retrieved information.

### AI-Powered SharedMemory

The SharedMemory architecture is designed to combine AI reasoning with persistent organizational data.

Rather than relying exclusively on a model's conversational context, ECHO maintains organizational knowledge in its cloud database.

This separation is important:

- The AI model provides language understanding and reasoning.
- PostgreSQL maintains persistent organizational memory.
- The retrieval layer supplies relevant historical information.
- Source references allow generated answers to be checked against original records.

**The objective: AI that understands organizational context without treating generated answers as unquestionable facts.**

---

## 08. Technology Stack

| Layer | Technology |
|---|---|
| Desktop application | Electron |
| Frontend | React |
| Frontend tooling | Vite |
| Backend | Python, FastAPI |
| Desktop integration | Electron APIs |
| Global keyboard input | uiohook-napi |
| AI provider | AdaptionLabs |
| Configured AI model | Qwen3.5-397B |
| Speech transcription | Deepgram |
| Audio processing | Web Audio API |
| Database | Supabase PostgreSQL |
| ORM | SQLAlchemy |
| Database driver | asyncpg |
| Object storage | Supabase Storage |
| Cloud hosting | Railway |
| Document processing | Python extraction pipeline |
| Real-time communication | WebSockets |

---

## 09. Cloud Infrastructure & Architecture

ECHO uses a cloud-backed architecture to maintain persistent organizational knowledge across application sessions.

### Infrastructure

| Service | Responsibility |
|---|---|
| Railway | Backend application hosting |
| Supabase PostgreSQL | Persistent relational database |
| Supabase Storage | Uploaded document storage |
| AdaptionLabs | Configured AI model provider |
| Deepgram | Live speech transcription |
| Electron | Desktop application |
| React | User interface |
| FastAPI | Backend API and orchestration |

### System Architecture

```text
+------------------------------------------+
|              ECHO DESKTOP                |
|                                          |
|       Electron + React + Vite            |
|                                          |
|   Floating Widget | Full Dashboard       |
+--------------------+---------------------+
                     |
                     | HTTPS / WebSocket
                     |
                     v
+------------------------------------------+
|            RAILWAY CLOUD                 |
|                                          |
|                FASTAPI                   |
|                                          |
|  Document Processing                     |
|  Meeting Management                      |
|  Knowledge Retrieval                     |
|  AI Orchestration                        |
|  Transcription Management                |
+--------------------+---------------------+
                     |
          +----------+-----------+
          |          |            |
          v          v            v
+-------------+ +----------+ +------------+
|  SUPABASE   | | ADAPTION | | DEEPGRAM   |
|             | |  LABS    | |            |
| PostgreSQL  | |          | | Live       |
|             | | Qwen3.5  | | Speech     |
| Persistent  | |  -397B   | | Transcrip- |
| Memory      | |          | | tion       |
+-------------+ +----------+ +------------+
       |
       v
+------------------------------------------+
|            SUPABASE STORAGE              |
|                                          |
|        Uploaded Organizational Files    |
|                                          |
|          PDF | DOCX | TXT | MD           |
+------------------------------------------+
```

### Cloud-First Design

Unlike a local-only knowledge application, ECHO requires a cloud PostgreSQL connection.

The backend validates `DATABASE_URL` during initialization and rejects SQLite configurations.

This architecture provides the foundation for:

- Persistent memory across application restarts.
- Centralized organizational knowledge.
- Cloud-hosted document storage.
- Consistent backend access.
- Future multi-user and multi-agent functionality.

---

## 10. Database & Storage Architecture

### PostgreSQL — Organizational Memory

ECHO uses PostgreSQL through SQLAlchemy's asynchronous database engine and the `asyncpg` driver.

Database initialization uses SQLAlchemy declarative models.

The application requires a valid cloud PostgreSQL connection.

SQLite is intentionally disabled.

### Supabase Storage — Document Persistence

Uploaded files are stored in Supabase Storage rather than the backend's temporary filesystem.

The configured storage bucket is:

```text
echo-documents
```

The backend processes uploaded documents, extracts their content, and maintains the corresponding application records in PostgreSQL.

### Database Initialization

The current database initialization uses:

```python
await conn.run_sync(Base.metadata.create_all)
```

This creates missing tables but does not automatically migrate existing tables when models change.

Alembic migrations are recommended for controlled production schema evolution.

---

## 11. Project Structure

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
│       │   ├── main.py
│       │   ├── config.py
│       │   ├── database.py
│       │   └── models.py
│       │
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
├── .env.example
├── .gitignore
├── package.json
├── Dockerfile
└── README.md
```

---

## 12. Getting Started

### Prerequisites

Make sure the following are installed:

- Windows 11
- Node.js 22 LTS or newer
- Python 3.10 or newer
- npm
- Supabase project
- Railway account for cloud deployment
- AdaptionLabs API key
- Deepgram API key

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
# AI PROVIDER
ADAPTION_API_KEY=your_adaption_api_key
ADAPTION_MODEL=qwen3.5-397b

# SPEECH TRANSCRIPTION
DEEPGRAM_API_KEY=your_deepgram_api_key

# CLOUD DATABASE
DATABASE_URL=your_supabase_postgresql_connection_string

# SUPABASE STORAGE
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_STORAGE_BUCKET=echo-documents

# APPLICATION
MAX_UPLOAD_MB=25
```

The database URL must use PostgreSQL with the asynchronous `asyncpg` driver.

The Deepgram and AdaptionLabs credentials must be configured for their respective integrations.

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

**Note:** The backend requires a reachable cloud PostgreSQL database and valid cloud service credentials, even when running locally.

---

## 13. API Reference

The backend exposes API operations for document ingestion, search, meeting management and transcription.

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

```text
http://127.0.0.1:8000/docs
```

---

## 14. Deployment Architecture

### Backend Deployment — Railway

The FastAPI backend runs as a cloud service on Railway.

Deployment requires:

1. A valid cloud PostgreSQL connection.
2. Supabase Storage configuration.
3. AdaptionLabs API credentials.
4. Deepgram API credentials.
5. Correct application startup configuration.
6. A working database connection.

### Database — Supabase

Supabase provides PostgreSQL persistence and object storage.

The database is mandatory for backend operation.

### Desktop — Electron

The desktop application communicates with the deployed backend rather than relying on a local SQLite database.

This separation allows the desktop interface and cloud intelligence services to evolve independently.

### Production Readiness

Before production use, the following should be addressed:

- Database connectivity monitoring.
- Database migrations with Alembic.
- API authentication and authorization.
- Restricted CORS origins.
- Secure document access.
- Database and storage consistency.
- Error handling and retry mechanisms.
- Logging and monitoring.
- Backup and recovery procedures.

---

## 15. Privacy & Security

Organizational information can be sensitive. ECHO is designed with explicit capture controls and a privacy-conscious architecture.

### Current safeguards

- Meeting recording requires explicit user action.
- A recording notice is presented before capture.
- Users can stop recording.
- The video track used to obtain Windows system audio is stopped immediately and is not uploaded.
- Deepgram receives audio for transcription.
- API keys remain on the backend.
- Uploaded documents are stored in Supabase Storage.
- Persistent application data is stored in cloud PostgreSQL.

### Current Security Limitations

The starter is not yet production-ready for confidential organizational data.

It does not yet implement all of the following:

- User authentication.
- Multi-tenant isolation.
- Source-level permission mirroring.
- Production encryption-at-rest configuration.
- Production audit enforcement.

Before using real organizational data, these controls must be implemented and tested.

Always obtain participant consent and follow applicable recording laws and organizational policies.

---

## 16. Development Roadmap

ECHO is being developed incrementally, with a focus on building a reliable foundation before introducing more advanced intelligence.

### Phase 1 — Desktop & Cloud Foundation

- [x] Electron desktop application
- [x] Floating widget
- [x] Full dashboard
- [x] FastAPI backend
- [x] Cloud PostgreSQL configuration
- [x] Supabase Storage integration
- [x] Document ingestion
- [x] Basic searchable index
- [x] Meeting records
- [x] Deepgram live transcription
- [x] Initial relational database schema
- [x] AdaptionLabs model configuration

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
- [ ] Historical decision tracking

### Phase 4 — Proactive Intelligence

- [ ] Live Memory Whisperer
- [ ] Applicability Proof Engine
- [ ] Evidence-backed contextual suggestions
- [ ] Contextual memory notifications
- [ ] SharedMemory orchestration
- [ ] Specialized agent collaboration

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

## 17. Current Limitations

ECHO is an actively developed prototype.

The current implementation provides the desktop foundation, cloud-backed database configuration, document ingestion, basic lexical search, meeting records and live transcription.

The AdaptionLabs model is configured in the backend settings. Individual AI capabilities should be considered operational only when their corresponding inference workflows have been implemented and tested.

Advanced knowledge extraction, SharedMemory orchestration, Memory Diff, contextual AI retrieval, multi-agent collaboration, integrations and the Applicability Proof Engine are planned capabilities.

Document uploads support PDF, DOCX, TXT and Markdown with a default 25 MB limit.

The current search implementation is lexical rather than full semantic retrieval.

System audio capture depends on Windows audio capture support and the selected playback device.

These distinctions are intentional: ECHO documents what exists today while making its future direction clear.

---

## 18. Why ECHO Matters

Organizations shouldn't have to repeatedly rediscover their own knowledge.

A team shouldn't need to search through hundreds of files to understand why a decision was made.

A new employee shouldn't have to reconstruct months of project history.

An AI assistant shouldn't confidently return an outdated decision without recognizing that it has changed.

ECHO aims to address these challenges by creating a persistent, connected and evolving organizational memory.

### Our Vision

Imagine joining an organization halfway through a major project.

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

---

## 19. The ECHO Difference

**We are not building another chatbot.**

We are building an organizational memory layer that aims to understand how knowledge is created, connected, changed and reused.

Our approach combines:

- Persistent cloud-backed memory.
- AI-powered information understanding.
- Historical knowledge preservation.
- SharedMemory architecture.
- Contextual retrieval.
- Evidence-based answers.
- Proactive organizational intelligence.

**ECHO — Because organizations should never have to forget what they have already learned.**

---

## 20. Built For

<p align="center">
  <strong>TRIVORA HACKATHON</strong>
</p>

<p align="center">
  <strong>PROJECT ECHO</strong>
</p>

<p align="center">
  From forgotten information to organizational intelligence.
</p>

Repository: [MDxWaasiq/echo-starter](https://github.com/MDxWaasiq/echo-starter)

---

## 21. Third-Party Acknowledgements

ECHO uses open-source frameworks and external services as part of its development.

Key technologies and services include:

- Electron
- React
- Vite
- Python
- FastAPI
- SQLAlchemy
- PostgreSQL
- Supabase
- Railway
- AdaptionLabs
- Deepgram

Refer to the project's third-party disclosures and applicable licenses for further information.

---

<p align="center">
  <strong>● ECHO</strong>
</p>

<p align="center">
  <em>Capture once. Understand deeply. Remember intelligently.</em>
</p>

<p align="center">
  <sub>Building the memory layer for organizations.</sub>
</p>
