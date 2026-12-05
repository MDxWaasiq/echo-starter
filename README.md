# ECHO — desktop companion + organizational memory starter

ECHO is a Windows-first prototype for the TRIVORA Project Echo problem statement. It starts with a small, always-on-top desktop widget and a separate full dashboard. The widget supports drag-and-drop document ingestion, push-to-talk transcription, and explicit meeting capture using the microphone plus Windows system playback audio.

> **Current scope:** this repository is a runnable foundation, not the finished organizational-memory product. It implements the Electron shell, FastAPI service, file ingestion, a searchable starter index, meeting records, live Deepgram transcription, and the initial relational schema. AI extraction into decisions, the live memory whisperer, OAuth connectors, summaries, and source-grounded generative answers are subsequent milestones and are not falsely represented as complete.

## 1. Requirements

- Windows 11 (first target)
- Node.js 22 LTS or newer
- Python 3.10 or newer
- npm
- A Deepgram API key for live transcription: <https://console.deepgram.com/>
- Optional: PostgreSQL/Supabase. Local development uses SQLite automatically.

## 2. Project layout

```text
apps/desktop/          Electron + React desktop widget and dashboard
services/api/          FastAPI API, upload parsing, meetings, Deepgram WebSocket proxy
db/schema.sql          PostgreSQL schema for the full initial memory model
data/uploads/          Local development upload storage
docs/                  Architecture, privacy, third-party and roadmap notes
.env.example           Environment variable template
```

## 3. Configure the backend

Quick setup from the repository root (PowerShell):

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\setup.ps1
```

Or follow the manual commands below. From the repository root, open PowerShell:

```powershell
Copy-Item .env.example .env
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r services\api\requirements.txt
```

Open `.env` and add your real `DEEPGRAM_API_KEY`. Keep that key on the backend; it is never placed in the Electron renderer.

Start the API from the repository root:

```powershell
uvicorn echo_api.main:app --app-dir services/api --host 127.0.0.1 --port 8000 --reload
```

Check the service:

- Health: <http://127.0.0.1:8000/health>
- API docs: <http://127.0.0.1:8000/docs>

The API creates a local SQLite database at `data/echo.db` on first run. This is for development only. The equivalent PostgreSQL schema is in `db/schema.sql`.

## 4. Configure the desktop app

Open a second PowerShell window:

```powershell
cd apps\desktop
npm install
npm run dev
```

The widget should open as a small floating window. Use its **Open ECHO app** action to open the larger dashboard. After setup, `scripts\run-echo.ps1` opens the API and desktop app in separate PowerShell windows.

### Global push-to-talk

The desktop process uses `uiohook-napi` to detect `Ctrl + Space` key-down and key-up globally. The native hook is optional at runtime: if it cannot load on a machine, the widget's on-screen **Hold to talk** button remains available. Native Node modules sometimes need rebuilding for the installed Electron version. The workspace `postinstall` script attempts that rebuild; if it fails, use the on-screen button and see the troubleshooting section.

### Drag-and-drop

Drop a `.pdf`, `.docx`, `.txt`, or `.md` file onto the widget. The API extracts text, stores the original file under `data/uploads/`, records its metadata and creates searchable text chunks. The file is processed in the background from the user's perspective only after the upload request has been accepted; this starter performs text extraction in the request path, so very large files may take a moment. The configured default limit is 25 MB.

## 5. Start a meeting (microphone + system audio)

1. Start the FastAPI backend and Electron app.
2. Click **Start meeting** in the widget.
3. Confirm the recording notice and start capture.
4. Allow microphone access.
5. Electron grants the desktop capture request the primary display and Windows loopback audio. The app uses the screen stream only to obtain its audio track; the video track is stopped immediately and is not uploaded.
6. ECHO mixes microphone and system audio into mono 16-bit PCM at 16 kHz and streams it to the backend.
7. The backend proxies the audio to Deepgram over its streaming WebSocket and sends interim/final transcript segments back to the widget.
8. Click **Stop meeting** to stop both audio sources and save the meeting transcript.

**Important:** system-audio capture through Electron's `audio: 'loopback'` is supported on Windows. The user must explicitly start the meeting capture. Use this only when the participants have been informed and recording is authorized. Some applications/devices may not expose audio as expected; microphone-only capture and uploaded recordings are the fallback paths.

## 6. API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/api/ingest` | Upload and index PDF/DOCX/TXT/MD |
| GET | `/api/search?q=...` | Basic lexical search over ingested text and saved transcripts |
| POST | `/api/meetings` | Create meeting record |
| GET | `/api/meetings` | List recent meetings |
| GET | `/api/meetings/{id}` | Get meeting and transcript |
| POST | `/api/meetings/{id}/finish` | Stop and finalize a meeting |
| WS | `/ws/transcribe?meeting_id=...` | Stream raw PCM audio through Deepgram |

## 7. PostgreSQL/Supabase setup

Create a PostgreSQL database, enable `pgvector`, and run `db/schema.sql` in the SQL editor. Then set `DATABASE_URL` in `.env`, for example:

```text
DATABASE_URL=postgresql+asyncpg://postgres:YOUR_PASSWORD@YOUR_HOST:5432/postgres
```

For Supabase's transaction pooler, use the connection string recommended by Supabase and its required SSL options. Do not commit the connection string.

## 8. Troubleshooting

### `uiohook-napi` does not load

- Continue using the on-screen hold-to-talk button.
- In `apps/desktop`, run `npm run rebuild:native`.
- Ensure Node.js, npm and Electron versions are supported by the installed native package. A Windows C++ build toolchain may be required if no prebuilt binary is available.

### System audio is missing

- Confirm you are on Windows 11 and click Start meeting (the system-audio permission is requested from a user gesture).
- Check the selected Windows playback device and volume.
- Try microphone-only mode to verify the rest of the pipeline.
- Turn off **Capture Windows system audio too** in the meeting card to use microphone-only meeting capture.
- If necessary, record a short sample externally and upload a supported audio file in a later ingestion milestone. This starter's upload parser is for text documents, not audio files.

### Deepgram connection fails

- Confirm `DEEPGRAM_API_KEY` is set in the root `.env`.
- Restart FastAPI after editing `.env`.
- Check network access to `wss://api.deepgram.com`.
- Check the API terminal for the upstream error. The key should never be copied into frontend code.

### API not reachable

- Start FastAPI before using uploads or meetings.
- Confirm `http://127.0.0.1:8000/health` works.
- Check that port 8000 is not already in use.

## 9. Safety and privacy

- Meeting capture is opt-in; there is no hidden or always-on recording.
- The widget shows a recording indicator and explicit Stop control.
- Audio is sent to the configured Deepgram account for transcription. Review its terms and privacy settings before using real organizational conversations.
- The starter API is intended for local development. It does **not** yet implement user authentication, multi-tenant isolation, source-level permission mirroring, encryption-at-rest configuration, or production audit enforcement. Do not deploy it with real company data until those controls are implemented.
- Keep `.env`, uploads and local database files out of Git.
- Get participant consent and follow applicable laws and organizational policy before recording.

## 10. Next milestones

1. Extract structured knowledge units and Decision Ledger records from ingested documents and meeting transcripts.
2. Add hybrid retrieval (PostgreSQL full-text + pgvector) and source citations.
3. Add Memory Diff: `new`, `extends`, `supersedes`, `contradicts`, `duplicate`.
4. Add the Live Memory Whisperer with throttled contextual retrieval and evidence-backed overlay cards.
5. Add Google Drive and GitHub connectors with OAuth, webhooks and incremental sync.
6. Add post-meeting summary, decisions, owners and action items.
7. Add reproducible evaluation, synthetic dataset, role-based permissions, audit log and cloud deployment.

## 11. Third-party disclosure

See `docs/THIRD_PARTY.md`. The hackathon submission should disclose all frameworks, libraries, model APIs, services, and AI development tools used.
