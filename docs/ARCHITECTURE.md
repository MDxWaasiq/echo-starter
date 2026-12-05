# ECHO architecture — milestone 1

## Desktop surfaces

- **Widget:** frameless, transparent, always-on-top Electron BrowserWindow.
- **Dashboard:** a second, conventional Electron BrowserWindow rendering the same React app in dashboard mode.
- **Preload boundary:** `contextBridge` exposes a small, explicit IPC surface. Renderer Node integration is disabled.
- **Global push-to-talk:** optional `uiohook-napi` key-down/key-up hook for Ctrl+Space; on-screen press-and-hold is the fallback.

## Audio path

1. User explicitly starts a meeting.
2. Renderer opens the microphone via `getUserMedia`.
3. Renderer requests display capture via `getDisplayMedia`; Electron's `setDisplayMediaRequestHandler` grants the primary screen and Windows loopback audio.
4. Renderer stops the video track immediately. Only the microphone and loopback audio tracks are mixed locally.
5. Audio is converted to mono 16 kHz signed 16-bit PCM and streamed to FastAPI over a WebSocket.
6. FastAPI proxies the PCM stream to Deepgram using the server-side API key.
7. Final transcript segments are persisted; interim segments are shown but not stored.

## Document path

Drop PDF/DOCX/TXT/MD into the widget -> `POST /api/ingest` -> validate size and type -> parse text -> hash/deduplicate -> store original file -> create chunks -> persist metadata.

## Persistence

- Local starter: SQLite + SQLAlchemy async.
- Production target: PostgreSQL with pgvector; SQL starter schema is in `db/schema.sql`.
- All IDs in the local SQLAlchemy prototype are string UUIDs; PostgreSQL schema uses UUID columns.

## Next memory-intelligence layer

Extract typed knowledge units from source spans; link units with `related_to`, `supersedes`, `contradicts`, `extends`, and `duplicates` edges; implement hybrid retrieval and evidence/abstention; then implement the Live Memory Whisperer with throttling and confidence thresholds.
