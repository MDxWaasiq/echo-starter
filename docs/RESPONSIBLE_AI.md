# Responsible AI and privacy checklist

- Meeting recording is opt-in and begins only after a user action.
- Keep an unmistakable recording indicator and Stop button visible.
- Inform participants and obtain consent before recording.
- The renderer does not receive the Deepgram API key. Audio is sent to the backend, then to the configured transcription provider.
- The starter stops the display video track immediately; video is not uploaded.
- Do not put real company data into the demo dataset.
- Before production: implement authentication, tenant isolation, source permission mirroring, retention controls, deletion workflow, encryption, audit enforcement, rate limiting and secure connector token storage.
- Do not let AI silently resolve contradictory decisions. Preserve both sources and ask for human review.
- Ground every generated claim in a source span and abstain when evidence is missing.
