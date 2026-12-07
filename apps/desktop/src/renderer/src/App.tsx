
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type DragEvent,
} from 'react'

import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  LayoutDashboard,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
  AudioLines,
  PanelTop,
} from 'lucide-react'

import {
  startAudioCapture,
  requestAudioSources,
  releaseAudioSources,
  type AudioSources,
  type TranscriptEvent,
} from './audio'

const API = 'https://echo-api-production-11e9716f.up.railway.app'

type LedgerDecision = {
  id: string
  decision: string
  rationale: string[]
  alternatives: string[]
  assumptions: string[]
  owner: string | null
  status: string
  decided_at: string | null
  created_at: string | null
  source: string
  source_type: string
  source_id: string | null
  source_title: string
  confidence: number | null
  relationships: Array<{ relation: string; related_decision: string; explanation: string | null }>
}

type TimelineEvent = {
  id: string
  type: string
  title: string
  content: string
  status: string
  event_at: string | null
  ingested_at: string | null
  source_type: string
  source_id: string | null
  source_title: string
  confidence: number | null
}

type Meeting = {
  id: string
  title: string
  status: string
  started_at: string
  ended_at?: string | null
  transcript_text: string
}

type MeetingMemoryDecision = {
  id: string
  decision: string
  rationale: string[]
  alternatives: string[]
  assumptions: string[]
  owner: string | null
  status: string
  decided_at: string | null
  created_at: string | null
  source: string
  source_type: string
  source_id: string
  source_title: string
  confidence: number | null
}

type MeetingMemoryData = {
  decisions: MeetingMemoryDecision[]
  actions: Array<{
    id: string
    description: string
    owner: string | null
    due_at: string | null
    status: string
  }>
  timeline: TimelineEvent[]
}

type AskSource = {
  kind: string
  id: string
  title: string
  source: string
}

type AskResponse = {
  answer: string
  sources: AskSource[]
  model?: string
  usage?: {
    input_tokens?: number
    output_tokens?: number
    total_tokens?: number
    cost?: number
  }
}

const UNAVAILABLE_ANSWER = 'I couldn’t find a reliable answer in ECHO memory.'

function safeAnswerForDisplay(input: unknown): string {
  if (typeof input !== 'string' || !input.trim()) return UNAVAILABLE_ANSWER

  let answer = input.trim().replace(/<think\b[^>]*>[\s\S]*?(?:<\/think\s*>|$)/gi, '')
  const finalTag = answer.match(/<final_answer\b[^>]*>([\s\S]*?)<\/final_answer\s*>/i)
    || answer.match(/<answer\b[^>]*>([\s\S]*?)<\/answer\s*>/i)
  if (finalTag) answer = finalTag[1]
  else if (/<(?:analysis|reasoning|chain_of_thought)\b/i.test(answer)) return UNAVAILABLE_ANSWER
  const finalAnswer = answer.match(/^\s*(?:#{1,6}\s*)?(?:\*\*)?(?:final answer|answer)(?:\*\*)?\s*[:：-]?\s*([\s\S]*)$/im)
  if (finalAnswer) answer = finalAnswer[1]

  answer = answer
    .split(/(?:^|\n)\s*(?:#{1,6}\s*)?(?:\*\*)?(?:thinking process|analysis(?: of (?:the )?(?:request|sources?|memory))?|reasoning|evaluation of sources|evidence evaluation|source analysis|retrieval(?: process| steps)?|chain of thought|sources?|references?)(?:\*\*)?\s*:?[ \t]*(?:\n|$)/i)[0]
    .replace(/\[source\s+\d+\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()

  const internalContent = /\b(?:thinking process|chain of thought|analyze the request|scan retrieved memory|evaluate sources|synthesize findings|let me analyze|my reasoning is|I (?:searched|scanned|retrieved|evaluated|compared|reviewed|analyzed|synthesized|looked up|checked|found)|(?:source|document|meeting)\s+#?\d+\s+(?:says|states|shows|indicates))\b/i.test(answer)
    || /^\s*(?:analysis|reasoning|sources?|references?)\s*:/i.test(answer)
  const listContent = /(?:^|\s)(?:\d+[.)]|[-*•])\s+/.test(answer)
  const sentenceCount = (answer.match(/[.!?](?:\s|$)/g) || []).length
  if (internalContent || listContent || answer.split(/\s+/).length > 36 || sentenceCount > 2) {
    return UNAVAILABLE_ANSWER
  }

  return answer || UNAVAILABLE_ANSWER
}

function formatAnswerSource(source: AskSource): string {
  const kind = source.kind === 'meeting'
    ? 'Meeting'
    : source.kind === 'document'
      ? 'Document'
      : 'ECHO memory'
  return `${kind} · ${source.title || source.source}`
}

type DocumentItem = {
  id: string
  filename: string
  mime_type: string | null
  status: string
  sha256: string | null
  created_at: string
  file_size: number | null
  characters: number
  duplicate_count: number
}

type MeetingInsight = {
  title: string
  detail: string
  kind: 'context' | 'risk' | 'question' | 'suggestion' | string
}

type MeetingTopic = { name: string; detail: string }
type MeetingFact = {
  id: string
  title: string | null
  unit_type: string
  content: string
  created_at?: string | null
}
type MeetingDecision = {
  text: string
  status: 'confirmed' | 'proposed' | 'unclear' | string
  evidence: string
  rationale?: string
  meeting_date?: string | null
}
type MeetingAction = {
  task: string
  owner?: string | null
  due?: string | null
}
type MeetingInsightsResponse = {
  related_memory?: { kind: string; id: string; title: string; excerpt: string; date?: string | null; source_label: string } | null
  referenced_meetings?: Array<{ number: number; title: string; date?: string | null; recap: string; meeting_id: string }>
  related_meetings?: Array<{ meeting_id: string; title: string; date?: string | null; recap: string }>
  discussion_summary?: string
  earlier_in_meeting?: string
  topics: MeetingTopic[]
  known_facts: MeetingFact[]
  previous_decisions: Array<Record<string, unknown>>
  decisions: MeetingDecision[]
  action_items: MeetingAction[]
  insights: MeetingInsight[]
  status: string
}

function App() {
  const isDashboard =
    new URLSearchParams(window.location.search).get('view') === 'dashboard'

  const [status, setStatus] = useState('Ready')
  const [recording, setRecording] = useState(false)
  const [meetingStarting, setMeetingStarting] = useState(false)
  const [voiceActive, setVoiceActive] = useState(false)
  const [voiceQuestion, setVoiceQuestion] = useState('')
  const [voiceAnswer, setVoiceAnswer] = useState('')
  const [voiceAnswerSources, setVoiceAnswerSources] = useState<AskSource[]>([])
  const [voiceThinking, setVoiceThinking] = useState(false)

  const [transcript, setTranscript] = useState('')
  const [interim, setInterim] = useState('')
  const [meetingTranscript, setMeetingTranscript] = useState('')
  const [meetingInterim, setMeetingInterim] = useState('')

  const [meetingTitle, setMeetingTitle] = useState('Team meeting')
  const [systemAudioEnabled, setSystemAudioEnabled] = useState(true)
  const [meetingId, setMeetingId] = useState<string | null>(null)
  const [meetingInsights, setMeetingInsights] = useState<MeetingInsightsResponse | null>(null)
  const [insightsLoading, setInsightsLoading] = useState(false)
  const [insightsUpdatedAt, setInsightsUpdatedAt] = useState('')
  const [insightsStatus, setInsightsStatus] = useState('Waiting for context')

  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [expandedMeetingId, setExpandedMeetingId] = useState<string | null>(null)
  const [meetingMemory, setMeetingMemory] = useState<Record<string, MeetingMemoryData>>({})
  const [meetingMemoryLoadingId, setMeetingMemoryLoadingId] = useState<string | null>(null)
  const [meetingMemoryTab, setMeetingMemoryTab] = useState<Record<string, 'ledger' | 'timeline'>>({})

  const [searchQuery, setSearchQuery] = useState('')
  const [askAnswer, setAskAnswer] = useState('')
  const [askSources, setAskSources] = useState<AskSource[]>([])
  const [searching, setSearching] = useState(false)

  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [deletingDocument, setDeletingDocument] = useState<string | null>(null)
  const [activePage, setActivePage] = useState<'overview' | 'documents' | 'ledger' | 'timeline'>('overview')
  const [ledger, setLedger] = useState<LedgerDecision[]>([])
  const [ledgerLoading, setLedgerLoading] = useState(false)
  const [ledgerScan, setLedgerScan] = useState<{ done: number; total: number; failed: number } | null>(null)
  const [ledgerScanMessage, setLedgerScanMessage] = useState('')
  const [timeline, setTimeline] = useState<TimelineEvent[]>([])
  const [timelineLoading, setTimelineLoading] = useState(false)
  const [timelineFilter, setTimelineFilter] = useState('all')

  const [uploading, setUploading] = useState(false)
  const [uploadComplete, setUploadComplete] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [showTranscript, setShowTranscript] = useState(false)

  // Meeting and push-to-talk must own separate captures. This allows ECHO
  // to keep listening to the meeting while a private Caps Lock question runs.
  const meetingCaptureRef = useRef<{ stop: () => Promise<void> } | null>(null)
  const pttCaptureRef = useRef<{ stop: () => Promise<void> } | null>(null)

  // Keep microphone permission and the input stream ready before push-to-talk.
  const preparedMicRef = useRef<AudioSources | null>(null)
  const micPreparationRef = useRef<Promise<AudioSources> | null>(null)

  const pttStartingRef = useRef(false)
  const transcriptRef = useRef('')
  const interimRef = useRef('')
  const meetingTranscriptRef = useRef('')
  const meetingInterimRef = useRef('')
  const voiceCancelRef = useRef(false)
  const voiceRequestRef = useRef(false)

  const meetingStartingRef = useRef(false)
  const recordingRef = useRef(false)
  recordingRef.current = recording
  const meetingStoppingRef = useRef(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Keep long-lived Electron IPC listeners connected to the latest React state.
  const meetingIdRef = useRef<string | null>(meetingId)
  const startVoiceHandlerRef = useRef<() => void>(() => {})
  const stopVoiceHandlerRef = useRef<() => void>(() => {})
  meetingIdRef.current = meetingId

  // Expand the floating Electron window while a voice answer is visible.
  // The optional cast keeps this file compatible with preload typings that
  // have not yet been updated with resizeWidget.
  useEffect(() => {
    if (isDashboard) return

    const widgetMode = recording || meetingStarting
      ? 'meeting'
      : voiceActive || voiceQuestion || voiceThinking || voiceAnswer
        ? 'answer'
        : 'compact'
    const echoWindow = window as Window & {
      echo?: {
        resizeWidget?: (mode: 'compact' | 'answer' | 'meeting') => Promise<void>
      }
    }

    void echoWindow.echo?.resizeWidget?.(widgetMode)
  }, [isDashboard, recording, meetingStarting, voiceActive, voiceQuestion, voiceThinking, voiceAnswer])

  // Live meeting intelligence: keep the latest transcript flowing to the API.
  // The backend persists each snapshot, so it becomes searchable memory for later meetings.
  useEffect(() => {
    if (!recording || !meetingId || isDashboard) return

    let cancelled = false
    let busy = false
    let lastSentText = ''
    let pendingText = ''
    let lastRequestAt = 0

    const analyseMeeting = async () => {
      const latest = `${meetingTranscriptRef.current} ${meetingInterimRef.current}`
        .replace(/\s+/g, ' ')
        .trim()
      if (latest.length < 12 || cancelled) return

      pendingText = latest
      const added = latest.length - lastSentText.length
      const enoughNewSpeech = added >= 24
      const heartbeatDue = Date.now() - lastRequestAt >= 7000
      if (!enoughNewSpeech && !heartbeatDue) return
      if (busy) return

      busy = true
      lastRequestAt = Date.now()
      const snapshot = pendingText
      setInsightsLoading(true)
      setInsightsStatus('Analysing meeting…')

      try {
        const response = await fetch(`${API}/api/meetings/${meetingId}/insights`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript_text: snapshot.slice(-10000) }),
          signal: AbortSignal.timeout(40000),
        })
        const data = await response.json() as MeetingInsightsResponse & { detail?: string }
        if (!response.ok) throw new Error(data.detail || 'Meeting analysis failed.')
        if (!cancelled) {
          setMeetingInsights(data)
          lastSentText = snapshot
          setInsightsUpdatedAt(new Date().toLocaleTimeString())
          setInsightsStatus(data.status === 'fallback'
            ? 'Meeting analysis unavailable'
            : 'Meeting context updated')
        }
      } catch (analysisError) {
        console.warn('[ECHO] Live meeting update failed:', analysisError)
        if (!cancelled) {
          const message = analysisError instanceof Error ? analysisError.message : ''
          setInsightsStatus(
            message.includes('fetch') || message.includes('NetworkError')
              ? 'API connection lost'
              : (message || 'AI analysis failed — check the API terminal.')
          )
        }
      } finally {
        busy = false
        if (!cancelled) setInsightsLoading(false)
        // If speech arrived while the previous request was running, send the newest
        // snapshot immediately instead of waiting for the next timer tick.
        const nowText = `${meetingTranscriptRef.current} ${meetingInterimRef.current}`.replace(/\s+/g, ' ').trim()
        if (!cancelled && nowText.length - lastSentText.length >= 24) {
          window.setTimeout(() => void analyseMeeting(), 150)
        }
      }
    }

    void analyseMeeting()
    const timer = window.setInterval(() => void analyseMeeting(), 1800)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [recording, meetingId, isDashboard])

  useEffect(() => {
    const removeStart = window.echo?.onPttStart(() => {
      startVoiceHandlerRef.current()
    })

    const removeStop = window.echo?.onPttStop(() => {
      stopVoiceHandlerRef.current()
    })

    // Warm the microphone as soon as the floating widget opens. This avoids
    // waiting for getUserMedia after the user has already started speaking.
    if (!isDashboard) {
      void getPreparedMicrophone().catch(warmupError => {
        console.warn('[ECHO] Microphone warm-up failed:', warmupError)
      })
    }

    if (isDashboard) {
      void loadMeetings()

      const refreshTimer = window.setInterval(() => {
        void loadMeetings()
      }, 3000)

      return () => {
        window.clearInterval(refreshTimer)
        removeStart?.()
        removeStop?.()
        void meetingCaptureRef.current?.stop()
        void pttCaptureRef.current?.stop()
      }
    }

    return () => {
      removeStart?.()
      removeStop?.()
      void meetingCaptureRef.current?.stop()
      void pttCaptureRef.current?.stop()

      const preparedMic = preparedMicRef.current
      preparedMicRef.current = null
      if (preparedMic) {
        releaseAudioSources(preparedMic)
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDashboard])

  async function getPreparedMicrophone(): Promise<AudioSources> {
    const existing = preparedMicRef.current
    const existingMicTrack = existing?.mic.getAudioTracks()[0]

    if (existing && existingMicTrack?.readyState === 'live') {
      return existing
    }

    if (micPreparationRef.current) {
      return micPreparationRef.current
    }

    const preparation = requestAudioSources(false)
    micPreparationRef.current = preparation

    try {
      const sources = await preparation
      preparedMicRef.current = sources
      return sources
    } finally {
      if (micPreparationRef.current === preparation) {
        micPreparationRef.current = null
      }
    }
  }

  function releasePreparedMicrophone() {
    const preparedMic = preparedMicRef.current
    preparedMicRef.current = null

    if (preparedMic) {
      releaseAudioSources(preparedMic)
    }
  }

  function onTranscriptEvent(event: TranscriptEvent) {
    if (event.type !== 'transcript' || !event.text) return

    if (event.is_final || event.speech_final) {
      transcriptRef.current = `${transcriptRef.current} ${event.text}`.trim()
      interimRef.current = ''
      setTranscript(transcriptRef.current)
      setInterim('')
      setVoiceQuestion(transcriptRef.current)
    } else {
      interimRef.current = event.text
      setInterim(event.text)
      setVoiceQuestion(`${transcriptRef.current} ${event.text}`.trim())
    }
  }

  function onMeetingTranscriptEvent(event: TranscriptEvent) {
    if (event.type !== 'transcript' || !event.text) return

    if (event.is_final || event.speech_final) {
      meetingTranscriptRef.current = `${meetingTranscriptRef.current} ${event.text}`.trim()
      meetingInterimRef.current = ''
      setMeetingTranscript(meetingTranscriptRef.current)
      setMeetingInterim('')
    } else {
      meetingInterimRef.current = event.text
      setMeetingInterim(event.text)
    }
  }

  // The IPC subscription calls these refs, never a stale render closure.
  startVoiceHandlerRef.current = () => { void startVoice() }
  stopVoiceHandlerRef.current = () => { void stopVoice() }

  async function startVoice() {
    if (
      pttStartingRef.current ||
      voiceActive ||
      voiceRequestRef.current
    ) return

    pttStartingRef.current = true
    voiceCancelRef.current = false
    transcriptRef.current = ''
    interimRef.current = ''

    setError('')
    setVoiceQuestion('')
    setVoiceAnswer('')
    setVoiceAnswerSources([])
    setVoiceThinking(false)
    setTranscript('')
    setInterim('')
    setVoiceActive(true)
    setStatus('Opening microphone…')

    try {
      const mediaSources = await getPreparedMicrophone()

      const capture = await startAudioCapture({
        includeSystemAudio: false,
        mediaSources,
        onTranscript: onTranscriptEvent,
        onStatus: setStatus,
      })

      pttCaptureRef.current = capture

      // The user may release the shortcut while the microphone and
      // transcription socket are still starting. Do not discard that audio:
      // immediately run the normal stop-and-ask flow once capture is ready.
      if (voiceCancelRef.current) {
        setVoiceActive(true)
        await stopVoice()
        return
      }

      setStatus('Listening — release Caps Lock to finish.')
    } catch (e) {
      setVoiceActive(false)
      releasePreparedMicrophone()
      void getPreparedMicrophone().catch(warmupError => {
        console.warn('[ECHO] Microphone re-warm failed:', warmupError)
      })
      setError(e instanceof Error ? e.message : 'Could not start voice capture.')
      setStatus('Voice capture failed.')
    } finally {
      pttStartingRef.current = false
    }
  }

  async function stopVoice() {
    if (!voiceActive && !pttStartingRef.current) return

    voiceCancelRef.current = true
    setVoiceActive(false)

    // If the Deepgram socket is still starting, wait for startVoice to assign
    // the capture handle; otherwise key-up would finalize an empty question.
    if (pttStartingRef.current && !pttCaptureRef.current) {
      setStatus('Finishing microphone startup…')
      return
    }

    setStatus('Finishing transcription…')

    try {
      await pttCaptureRef.current?.stop()
    } catch (e) {
      console.error('Voice capture stop error:', e)
      setError(e instanceof Error ? e.message : 'Could not finish voice capture.')
    }

    pttCaptureRef.current = null

    // startAudioCapture stops the stream it used. Prepare a fresh stream now
    // so the next Caps Lock press is ready immediately.
    preparedMicRef.current = null
    void getPreparedMicrophone().catch(warmupError => {
      console.warn('[ECHO] Microphone re-warm failed:', warmupError)
    })

    const question = `${transcriptRef.current} ${interimRef.current}`.trim()
    interimRef.current = ''
    setInterim('')

    if (question.length < 2) {
      setStatus('No clear speech detected. Hold the shortcut and try again.')
      return
    }

    if (voiceRequestRef.current) return
    voiceRequestRef.current = true
    setVoiceQuestion(question)
    setVoiceThinking(true)
    setStatus('Thinking…')

    try {
      const liveMeetingContext = recordingRef.current
        ? `${meetingTranscriptRef.current} ${meetingInterimRef.current}`.trim().slice(-18000)
        : ''
      const contextualQuestion = liveMeetingContext
        ? `You are assisting during a live meeting. Use the meeting transcript below as the immediate context for the user's question. Answer directly and practically. If the transcript does not contain enough information, say so rather than inventing details.\n\nLIVE MEETING TRANSCRIPT:\n${liveMeetingContext}\n\nUSER QUESTION:\n${question}`
        : question

      const activeMeetingId = meetingIdRef.current
      const askUrl = recordingRef.current && activeMeetingId
        ? `${API}/api/meetings/${activeMeetingId}/ask`
        : `${API}/api/ask`
      const response = await fetch(askUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: recordingRef.current && activeMeetingId
          ? JSON.stringify({
              question,
              transcript_text: `${meetingTranscriptRef.current} ${meetingInterimRef.current}`.trim().slice(-18000),
            })
          : JSON.stringify({ question: contextualQuestion }),
      })
      const data = await response.json() as AskResponse & { detail?: string }
      if (!response.ok) throw new Error(data.detail || 'ECHO could not answer that question.')
      setVoiceAnswer(safeAnswerForDisplay(data.answer))
      setVoiceAnswerSources(Array.isArray(data.sources) ? data.sources : [])
      setStatus('Answer ready.')
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not get an answer from ECHO.'
      setError(
        message.includes('fetch') || message.includes('NetworkError')
          ? 'Cannot reach the cloud ECHO API. Check your internet connection and the Railway service.'
          : message
      )
      setStatus('Could not answer that question.')
    } finally {
      setVoiceThinking(false)
      voiceRequestRef.current = false
    }
  }

  async function startMeeting() {
    if (
      meetingStartingRef.current ||
      meetingStoppingRef.current ||
      recording ||
      voiceActive ||
      pttStartingRef.current
    ) {
      return
    }

    meetingStartingRef.current = true
    setMeetingStarting(true)

    setError('')
    setStatus('Preparing meeting capture…')

    let mediaSources: AudioSources | null = null
    let createdMeetingId: string | null = null

    try {
      // Meeting mode owns its microphone stream, so release the idle
      // push-to-talk stream before requesting microphone + system audio.
      releasePreparedMicrophone()
      mediaSources = await requestAudioSources(systemAudioEnabled)

      const response = await fetch(`${API}/api/meetings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: meetingTitle.trim() || 'Untitled meeting',
          source: 'desktop',
        }),
      })

      if (!response.ok) {
        throw new Error(
          `Could not create meeting: ${await response.text()}`
        )
      }

      const meeting = await response.json() as Meeting
      createdMeetingId = meeting.id

      setMeetingId(meeting.id)
      setMeetingInsights(null)
      setInsightsUpdatedAt('')
      setTranscript('')
      setInterim('')
      transcriptRef.current = ''
      setMeetingTranscript('')
      setMeetingInterim('')
      meetingTranscriptRef.current = ''
      meetingInterimRef.current = ''

      const capture = await startAudioCapture({
        meetingId: meeting.id,
        includeSystemAudio: systemAudioEnabled,
        mediaSources,
        onTranscript: onMeetingTranscriptEvent,
        onStatus: setStatus,
      })

      meetingCaptureRef.current = capture

      setRecording(true)
      setShowTranscript(true)

      setStatus('Meeting recording is active.')
    } catch (e) {
      if (mediaSources) {
        releaseAudioSources(mediaSources)
      }

      meetingCaptureRef.current = null
      setRecording(false)
      setMeetingId(null)

      const message =
        e instanceof Error
          ? e.message
          : 'Could not start meeting capture.'

      setError(message)
      setStatus('Meeting capture did not start.')

      if (createdMeetingId) {
        try {
          await fetch(
            `${API}/api/meetings/${createdMeetingId}/finish`,
            { method: 'POST' }
          )
        } catch (finishError) {
          console.error(
            'Could not finalize failed meeting:',
            finishError
          )
        }
      }
    } finally {
      meetingStartingRef.current = false
      setMeetingStarting(false)

      if (!isDashboard) {
        void getPreparedMicrophone().catch(warmupError => {
          console.warn('[ECHO] Microphone re-warm failed:', warmupError)
        })
      }

      if (isDashboard) {
        void loadMeetings()
      }
    }
  }

  async function stopMeeting() {
    if (
      meetingStoppingRef.current ||
      !recording
    ) {
      return
    }

    meetingStoppingRef.current = true

    const id = meetingId

    setStatus('Finishing transcript…')
    setRecording(false)

    try {
      await meetingCaptureRef.current?.stop()
    } catch (e) {
      console.error('Audio stop error:', e)
      setError('Audio stopped with a warning. Checking saved transcript.')
    } finally {
      meetingCaptureRef.current = null
      if (!isDashboard) {
        void getPreparedMicrophone().catch(warmupError => {
          console.warn('[ECHO] Microphone re-warm failed:', warmupError)
        })
      }
    }

    if (id) {
      try {
        const response = await fetch(
          `${API}/api/meetings/${id}/finish`,
          { method: 'POST' }
        )

        if (!response.ok) {
          throw new Error(await response.text())
        }

        const completedMeeting = await response.json() as Meeting

        setMeetingTranscript(completedMeeting.transcript_text || '')
        meetingTranscriptRef.current = completedMeeting.transcript_text || ''

        setStatus('Meeting completed. Transcript saved.')
      } catch (e) {
        console.error('Meeting finalization error:', e)

        setError(
          e instanceof Error
            ? `Meeting audio stopped, but finalization failed: ${e.message}`
            : 'Meeting audio stopped, but finalization failed.'
        )
      }
    }

    setMeetingId(null)
    meetingStoppingRef.current = false

    if (isDashboard) {
      await loadMeetings()
    }
  }

  async function uploadFiles(files: FileList | File[]) {
    const selected = Array.from(files)

    if (!selected.length || uploading) {
      return
    }

    setUploading(true)
    setError('')

    try {
      for (const file of selected) {
        const form = new FormData()
        form.append('file', file)

        const response = await fetch(`${API}/api/ingest`, {
          method: 'POST',
          body: form,
        })

        const payload = await response.json()

        if (!response.ok) {
          throw new Error(
            `${file.name}: ${payload.detail || response.statusText}`
          )
        }

        setStatus(
          `${file.name}: ${payload.status} · ${payload.chunks ?? 0} searchable chunks`
        )
      }

      setUploadComplete(true)

      window.setTimeout(() => {
        setUploadComplete(false)
      }, 1400)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Upload failed.'
      )
    } finally {
      setUploading(false)
      setDragging(false)

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }

      if (isDashboard) {
        void loadMeetings()

        if (activePage === 'documents') {
          void loadDocuments()
        }
      }
    }
  }

  async function loadMeetings() {
    try {
      const response = await fetch(`${API}/api/meetings`)

      if (!response.ok) {
        return
      }

      const data = await response.json() as Meeting[]
      setMeetings(data)
    } catch {
      // API may not have started yet.
    }
  }

  async function loadDocuments() {
    setDocumentsLoading(true)

    try {
      const response = await fetch(`${API}/api/documents`)

      if (!response.ok) {
        throw new Error('Could not load documents.')
      }

      const data = await response.json() as DocumentItem[]
      setDocuments(data)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not load documents.'
      )
    } finally {
      setDocumentsLoading(false)
    }
  }

  async function loadLedger() {
    setLedgerLoading(true)
    setError('')
    try {
      const response = await fetch(`${API}/api/decisions`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not load the Decision Ledger.')
      setLedger(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the Decision Ledger.')
    } finally {
      setLedgerLoading(false)
    }
  }

  async function analyzeSavedMeetings() {
    if (ledgerScan) return
    const candidates = meetings.filter(
      meeting => meeting.status !== 'recording' && (meeting.transcript_text?.trim().length || 0) > 20
    )
    if (!candidates.length) {
      setLedgerScanMessage('There are no completed meetings with enough saved transcript to analyze yet.')
      return
    }

    const accepted = window.confirm(
      `Analyze ${candidates.length} saved meeting transcripts for confirmed decisions and action items? This uses ECHO’s AI provider and may use AI credits.`
    )
    if (!accepted) return

    setLedgerScanMessage('')
    setLedgerScan({ done: 0, total: candidates.length, failed: 0 })
    let failed = 0
    for (let index = 0; index < candidates.length; index += 1) {
      const meeting = candidates[index]
      try {
        const existingResponse = await fetch(`${API}/api/meetings/${meeting.id}/memory`)
        const existing = await existingResponse.json() as MeetingMemoryData & { detail?: string }
        if (!existingResponse.ok) throw new Error(existing.detail || 'Could not read meeting memory.')

        if (!existing.decisions.length && !existing.actions.length) {
          const response = await fetch(`${API}/api/meetings/${meeting.id}/insights`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ transcript_text: meeting.transcript_text.slice(-18000) }),
          })
          const result = await response.json() as { detail?: string }
          if (!response.ok) throw new Error(result.detail || 'Meeting analysis failed.')

          const memoryResponse = await fetch(`${API}/api/meetings/${meeting.id}/memory`)
          const memory = await memoryResponse.json() as MeetingMemoryData
          if (memoryResponse.ok) {
            setMeetingMemory(current => ({ ...current, [meeting.id]: memory }))
          }
        } else {
          setMeetingMemory(current => ({ ...current, [meeting.id]: existing }))
        }
      } catch (scanError) {
        failed += 1
        console.warn('[ECHO] Saved meeting analysis failed:', scanError)
      }
      setLedgerScan({ done: index + 1, total: candidates.length, failed })
    }

    await Promise.all([loadLedger(), loadTimeline()])
    setLedgerScan(null)
    setLedgerScanMessage(
      failed
        ? `Finished checking ${candidates.length} meetings; ${failed} could not be analyzed. Refresh and try those again.`
        : `Finished checking ${candidates.length} meetings. The ledger now shows confirmed decisions; meetings with no confirmed decision remain out of the ledger.`
    )
  }

  async function loadTimeline() {
    setTimelineLoading(true)
    setError('')
    try {
      const response = await fetch(`${API}/api/memory/timeline?limit=150`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not load the Memory Timeline.')
      setTimeline(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the Memory Timeline.')
    } finally {
      setTimelineLoading(false)
    }
  }

  async function toggleMeetingMemory(meetingId: string, forceRefresh = false) {
    if (expandedMeetingId === meetingId && !forceRefresh) {
      setExpandedMeetingId(null)
      return
    }
    setExpandedMeetingId(meetingId)
    setMeetingMemoryTab(current => ({ ...current, [meetingId]: current[meetingId] || 'ledger' }))
    if (meetingMemory[meetingId] && !forceRefresh) return

    setMeetingMemoryLoadingId(meetingId)
    try {
      let response = await fetch(`${API}/api/meetings/${meetingId}/memory`)
      let data = await response.json() as MeetingMemoryData & { detail?: string }
      if (!response.ok) throw new Error(data.detail || 'Could not load this meeting’s memory.')

      const meeting = meetings.find(item => item.id === meetingId)
      const hasSavedItems = data.decisions.length > 0 || data.actions.length > 0
      if (!hasSavedItems && (meeting?.transcript_text?.trim().length || 0) > 20) {
        const analysisResponse = await fetch(`${API}/api/meetings/${meetingId}/insights`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript_text: meeting!.transcript_text.slice(-18000) }),
        })
        const analysis = await analysisResponse.json() as { detail?: string }
        if (!analysisResponse.ok) throw new Error(analysis.detail || 'Could not analyze this meeting.')
        response = await fetch(`${API}/api/meetings/${meetingId}/memory`)
        data = await response.json() as MeetingMemoryData & { detail?: string }
        if (!response.ok) throw new Error(data.detail || 'Could not refresh this meeting’s memory.')
      }
      setMeetingMemory(current => ({ ...current, [meetingId]: data }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load this meeting’s memory.')
      setExpandedMeetingId(null)
    } finally {
      setMeetingMemoryLoadingId(current => current === meetingId ? null : current)
    }
  }

  function formatDate(value: string | null) {
    if (!value) return 'Date not recorded'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? 'Date not recorded' : date.toLocaleString()
  }

  async function deleteDocument(document: DocumentItem) {
    const confirmed = window.confirm(
      `Delete "${document.filename}"?\n\nThis removes the uploaded file and its searchable chunks. Linked knowledge units and decisions are preserved.`
    )

    if (!confirmed || deletingDocument) {
      return
    }

    setDeletingDocument(document.id)
    setError('')

    try {
      const response = await fetch(
        `${API}/api/documents/${document.id}`,
        { method: 'DELETE' }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.detail || 'Could not delete document.')
      }

      setDocuments(current =>
        current.filter(item => item.id !== document.id)
      )

      setStatus(`${document.filename} deleted.`)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not delete document.'
      )
    } finally {
      setDeletingDocument(null)
    }
  }

  function formatFileSize(bytes: number | null) {
    if (bytes === null || bytes === undefined) {
      return 'Unknown size'
    }

    if (bytes < 1024) {
      return `${bytes} B`
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  // Ask ECHO using the AI endpoint.
  async function runSearch(event?: FormEvent) {
    event?.preventDefault()

    const question = searchQuery.trim()

    if (question.length < 2 || searching) {
      return
    }

    setSearching(true)
    setError('')
    setAskAnswer('')
    setAskSources([])

    try {
      const response = await fetch(`${API}/api/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question }),
      })

      const data = await response.json() as AskResponse & { detail?: string }

      if (!response.ok) {
        throw new Error(data.detail || 'ECHO could not answer that question.')
      }

      setAskAnswer(safeAnswerForDisplay(data.answer))
      setAskSources(Array.isArray(data.sources) ? data.sources : [])
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not get an answer from ECHO.'
      )
    } finally {
      setSearching(false)
    }
  }

  function onDragOver(event: DragEvent) {
    event.preventDefault()
    setDragging(true)
  }

  function onDragLeave(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)

    if (event.dataTransfer.files?.length) {
      void uploadFiles(event.dataTransfer.files)
    }
  }

  if (isDashboard) {
    return (
      <main className="dashboard-shell">
        <aside className="sidebar">
          <div className="brand">
            <span className="brand-mark">
              <BrainCircuit size={21} />
            </span>

            <div>
              <b>ECHO</b>
              <small>Organizational memory</small>
            </div>
          </div>

          <div className="side-label">WORKSPACE</div>

          <button
            className={`nav-item ${activePage === 'overview' ? 'active' : ''}`}
            onClick={() => setActivePage('overview')}
          >
            <LayoutDashboard size={17} />
            Overview
          </button>

          <button
            className={`nav-item ${activePage === 'documents' ? 'active' : ''}`}
            onClick={() => {
              setActivePage('documents')
              void loadDocuments()
            }}
          >
            <FileText size={17} />
            Documents
          </button>

          <button
            className="nav-item"
            onClick={() =>
              document.getElementById('memory-search')?.focus()
            }
          >
            <Search size={17} />
            Ask ECHO
          </button>

          <button
            className="nav-item"
            onClick={() =>
              document.getElementById('meetings-section')?.scrollIntoView({
                behavior: 'smooth',
              })
            }
          >
            <AudioLines size={17} />
            Meetings
          </button>

          <button
            className={`nav-item ${activePage === 'ledger' ? 'active' : ''}`}
            onClick={() => { setActivePage('ledger'); void loadLedger() }}
          >
            <History size={17} />
            Decision ledger
          </button>

          <button
            className={`nav-item ${activePage === 'timeline' ? 'active' : ''}`}
            onClick={() => { setActivePage('timeline'); void loadTimeline() }}
          >
            <Activity size={17} />
            Memory timeline
          </button>

          <div className="sidebar-bottom">
            <ShieldCheck size={16} />
            Local prototype
          </div>
        </aside>

        <section className="dashboard-main">
          {activePage === 'ledger' ? (
            <>
              <header className="dashboard-header">
                <div>
                  <div className="eyebrow">ORGANIZATIONAL DECISIONS</div>
                  <h1>Decision Ledger</h1>
                  <p>Confirmed decisions and stated plans, with owners and transcript evidence linked to each meeting.</p>
                </div>
                <div className="ledger-actions">
                  <button className="button button-secondary" onClick={() => void loadLedger()} disabled={ledgerLoading || Boolean(ledgerScan)}>
                    <RefreshCw size={15} className={ledgerLoading ? 'spin' : ''} /> Refresh
                  </button>
                  <button className="button button-primary" onClick={() => void analyzeSavedMeetings()} disabled={Boolean(ledgerScan)}>
                    {ledgerScan ? <LoaderCircle size={15} className="spin" /> : <History size={15} />}
                    {ledgerScan ? `Checking ${ledgerScan.done}/${ledgerScan.total}` : 'Analyze saved meetings'}
                  </button>
                </div>
              </header>
              {ledgerScan && (
                <div className="ledger-scan-progress" role="status" aria-live="polite">
                  <div><LoaderCircle size={16} className="spin" /><span>Reviewing saved meeting transcripts</span><b>{ledgerScan.done}/{ledgerScan.total}</b></div>
                  <progress max={ledgerScan.total} value={ledgerScan.done} />
                  <small>Only transcript-supported decisions and action items are saved. {ledgerScan.failed ? `${ledgerScan.failed} meeting(s) failed so far.` : ''}</small>
                </div>
              )}
              {ledgerScanMessage && !ledgerScan && <div className="ledger-scan-message" role="status">{ledgerScanMessage}</div>}
              <div className="ledger-summary">
                <div><small>Ledger items</small><b>{ledger.length}</b></div>
                <div><small>Confirmed</small><b>{ledger.filter(item => item.status === 'active').length}</b></div>
                <div><small>Planned</small><b>{ledger.filter(item => item.status === 'planned').length}</b></div>
              </div>
              {ledgerLoading ? <div className="empty-state"><LoaderCircle size={24} className="spin" /><b>Loading decisions...</b></div> : ledger.length === 0 ? (
                <div className="empty-state"><History size={28} /><b>No decisions or plans saved yet</b><span>Use “Analyze saved meetings” above to check completed transcripts. ECHO records explicit plans separately from confirmed decisions.</span></div>
              ) : <div className="memory-list">{ledger.map(item => (
                <article className="memory-card" key={item.id}>
                  <div className="memory-card-top"><span className="memory-type">{item.status === 'planned' ? 'PLAN' : 'DECISION'}</span><span className={`memory-status ${item.status === 'active' ? 'is-active' : item.status === 'planned' ? 'is-planned' : ''}`}>{item.status === 'active' ? 'confirmed' : item.status}</span></div>
                  <h2>{item.decision}</h2>
                  <div className="memory-meta"><span>{formatDate(item.decided_at || item.created_at)}</span>{item.owner && <span>Owner: {item.owner}</span>}{item.confidence !== null && <span>Confidence: {Math.round(item.confidence * 100)}%</span>}</div>
                  {item.rationale?.length > 0 && <div className="memory-detail"><b>Rationale</b><ul>{item.rationale.map((x,i)=><li key={i}>{x}</li>)}</ul></div>}
                  {item.alternatives?.length > 0 && <div className="memory-detail"><b>Alternatives considered</b><p>{item.alternatives.join(' · ')}</p></div>}
                  {item.assumptions?.length > 0 && <div className="memory-detail"><b>Assumptions</b><p>{item.assumptions.join(' · ')}</p></div>}
                  <div className="memory-source"><FileText size={14}/><div><b>Source: {item.source_title}</b><small>{item.source_type}{item.source_id ? ` · ${item.source_id}` : ''}</small><p>{item.source}</p></div></div>
                  {item.relationships?.length > 0 && <div className="memory-relations"><b>Recorded relationships</b>{item.relationships.map((rel,i)=><div key={i}><span>{rel.relation}</span>{rel.related_decision}{rel.explanation ? ` — ${rel.explanation}` : ''}</div>)}</div>}
                </article>
              ))}</div>}
            </>
          ) : activePage === 'timeline' ? (
            <>
              <header className="dashboard-header">
                <div>
                  <div className="eyebrow">HOW ORGANIZATIONAL MEMORY EVOLVES</div>
                  <h1>Memory Timeline</h1>
                  <p>See when ECHO saved meetings, documents, decisions, and actions, then follow each entry back to its source.</p>
                </div>
                <button className="button button-secondary" onClick={() => void loadTimeline()} disabled={timelineLoading}>
                  <RefreshCw size={15} className={timelineLoading ? 'spin' : ''} /> Refresh
                </button>
              </header>
              <div className="timeline-toolbar">
                <span>{timeline.length} memory events</span>
                <select value={timelineFilter} onChange={e => setTimelineFilter(e.target.value)} aria-label="Filter timeline">
                  <option value="all">All events</option><option value="decision">Decisions</option><option value="action">Action items</option><option value="meeting">Meetings</option><option value="document">Documents</option><option value="knowledge">Knowledge</option>
                </select>
              </div>
              {timelineLoading ? <div className="empty-state"><LoaderCircle size={24} className="spin"/><b>Loading memory timeline...</b></div> : timeline.filter(event => timelineFilter === 'all' || event.type === timelineFilter).length === 0 ? (
                <div className="empty-state"><Activity size={28}/><b>No timeline events found</b><span>Ingested documents, meetings, and extracted knowledge will be shown here.</span></div>
              ) : <div className="timeline-list">{timeline.filter(event => timelineFilter === 'all' || event.type === timelineFilter).map(event => (
                <article className="timeline-event" key={`${event.type}-${event.id}`}>
                  <div className={`timeline-marker marker-${event.type}`}></div>
                  <div className="timeline-event-card">
                    <div className="memory-card-top"><span className="memory-type">{event.type}</span><span className="memory-status">{event.status}</span></div>
                    <h2>{event.title}</h2><p>{event.content}</p>
                    <div className="memory-meta"><span>Event date: {formatDate(event.event_at)}</span><span>Added to ECHO: {formatDate(event.ingested_at)}</span></div>
                    <div className="memory-source"><FileText size={14}/><div><b>{event.source_title}</b><small>{event.source_type}{event.source_id ? ` · ${event.source_id}` : ''}</small></div></div>
                  </div>
                </article>
              ))}</div>}
            </>
          ) : activePage === 'documents' ? (
            <>
              <header className="dashboard-header">
                <div>
                  <div className="eyebrow">KNOWLEDGE LIBRARY</div>
                  <h1>Documents</h1>
                  <p>Manage the files ECHO has indexed and remembers.</p>
                </div>

                <div className="document-actions">
                  <button
                    className="button button-secondary"
                    onClick={() => void loadDocuments()}
                    disabled={documentsLoading}
                  >
                    <RefreshCw
                      size={15}
                      className={documentsLoading ? 'spin' : ''}
                    />
                    Refresh
                  </button>

                  <button
                    className="button button-primary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadCloud size={15} />
                    Upload files
                  </button>
                </div>
              </header>

              <div className="document-summary">
                <div>
                  <small>Total documents</small>
                  <b>{documents.length}</b>
                </div>

                <div>
                  <small>Duplicate entries</small>
                  <b>
                    {documents.filter(doc => doc.duplicate_count > 1).length}
                  </b>
                </div>

                <div>
                  <small>Indexed characters</small>
                  <b>
                    {documents.reduce(
                      (total, doc) => total + doc.characters,
                      0
                    ).toLocaleString()}
                  </b>
                </div>
              </div>

              <section className="documents-section">
                <div className="section-title">
                  <div>
                    <h2>Your documents</h2>
                    <p>Uploaded files and their indexing status.</p>
                  </div>
                </div>

                {documentsLoading ? (
                  <div className="empty-state">
                    <LoaderCircle size={24} className="spin" />
                    <b>Loading documents...</b>
                  </div>
                ) : documents.length === 0 ? (
                  <div className="empty-state">
                    <FileText size={28} />
                    <b>No documents uploaded yet</b>
                    <span>
                      Upload a PDF, DOCX, TXT or MD file to get started.
                    </span>

                    <button
                      className="button button-primary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <UploadCloud size={15} />
                      Upload your first document
                    </button>
                  </div>
                ) : (
                  <div className="document-list">
                    {documents.map(doc => (
                      <article className="document-row" key={doc.id}>
                        <div className="document-icon">
                          <FileText size={21} />
                        </div>

                        <div className="document-info">
                          <div className="document-name-line">
                            <b>{doc.filename}</b>

                            {doc.duplicate_count > 1 && (
                              <span className="duplicate-badge">
                                <AlertTriangle size={12} />
                                Duplicate group · {doc.duplicate_count}
                              </span>
                            )}
                          </div>

                          <div className="document-meta">
                            <span>
                              <HardDrive size={12} />
                              {formatFileSize(doc.file_size)}
                            </span>

                            <span>
                              <CalendarDays size={12} />
                              {new Date(doc.created_at).toLocaleDateString()}
                            </span>

                            <span>
                              {doc.characters.toLocaleString()} characters
                            </span>
                          </div>

                          <div className="document-status">
                            <span className="status-dot" />
                            {doc.status}
                          </div>
                        </div>

                        <button
                          className="document-delete"
                          onClick={() => void deleteDocument(doc)}
                          disabled={deletingDocument !== null}
                          title="Delete document"
                          aria-label={`Delete ${doc.filename}`}
                        >
                          {deletingDocument === doc.id
                            ? <LoaderCircle size={17} className="spin" />
                            : <Trash2 size={17} />}
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            <>
              <header className="dashboard-header">
                <div>
                  <div className="eyebrow">YOUR WORKSPACE</div>
                  <h1>Organizational memory</h1>
                  <p>Find the knowledge your team has already created.</p>
                </div>

                <button
                  className="button button-secondary"
                  onClick={() => window.echo.showWidget()}
                >
                  <PanelTop size={16} />
                  Show widget
                </button>
              </header>

              <form className="search-card" onSubmit={runSearch}>
                <div className="search-heading">
                  <BrainCircuit size={20} />
                  <b>Ask ECHO</b>
                </div>

                <div className="search-row">
                  <Search size={18} />

                  <input
                    id="memory-search"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Ask about a decision, meeting, document, or previous discussion…"
                  />

                  <button
                    className="button button-primary"
                    disabled={searching}
                  >
                    {searching
                      ? <LoaderCircle className="spin" size={16} />
                      : 'Ask ECHO'}
                  </button>
                </div>

                <small>
                  Ask questions in natural language. ECHO retrieves matching
                  organizational memories and generates an answer with sources.
                </small>
              </form>

              {askAnswer && (
                <section className="results-section">
                  <article className="result-card echo-compact-result">
                    <span className="ptt-answer-label">ANSWER</span>
                    <p className="echo-answer">{askAnswer}</p>
                    {askSources.length > 0 && (
                      <div className="answer-sources">
                        <span className="ptt-answer-label">SOURCE</span>
                        <small>{askSources.slice(0, 3).map(formatAnswerSource).join(' · ')}</small>
                      </div>
                    )}
                    {askSources.length === 0 && (
                      <div className="answer-sources">
                        <small>No supporting source found in ECHO memory.</small>
                      </div>
                    )}
                  </article>
                </section>
              )}

              <section className="dashboard-grid">
                <article className="stat-card">
                  <span className="stat-icon">
                    <FileText />
                  </span>

                  <div>
                    <small>Documents indexed</small>
                    <b>Manage your documents</b>
                    <p>PDF, DOCX, TXT and MD</p>
                  </div>

                  <button
                    className="icon-button"
                    onClick={() => {
                      setActivePage('documents')
                      void loadDocuments()
                    }}
                  >
                    <FolderOpen size={17} />
                  </button>
                </article>

                <article className="stat-card">
                  <span className="stat-icon purple">
                    <AudioLines />
                  </span>

                  <div>
                    <small>Meeting memory</small>
                    <b>{meetings.length} meetings</b>
                    <p>Transcripts saved by ECHO</p>
                  </div>

                  <button
                    className="icon-button"
                    onClick={() => void loadMeetings()}
                  >
                    <History size={17} />
                  </button>
                </article>
              </section>

              <section
                id="meetings-section"
                className="meetings-section"
              >
                <div className="section-title">
                  <div>
                    <h2>Recent meetings</h2>
                    <p>Transcripts captured by your desktop companion.</p>
                  </div>

                  <button
                    className="button button-secondary"
                    onClick={() => void loadMeetings()}
                  >
                    Refresh
                  </button>
                </div>

                {meetings.length === 0 ? (
                  <div className="empty-state">
                    <AudioLines size={25} />
                    <b>No meetings yet</b>
                    <span>Start a meeting from the floating widget.</span>
                  </div>
                ) : (
                  meetings.map(meeting => (
                    <article className={`meeting-row ${expandedMeetingId === meeting.id ? 'is-expanded' : ''}`} key={meeting.id}>
                      <div className="meeting-symbol">
                        <AudioLines size={18} />
                      </div>

                      <div className="meeting-info">
                        <b>{meeting.title}</b>

                        <small>
                          {new Date(meeting.started_at).toLocaleString()}
                          {' · '}
                          {meeting.status}
                        </small>

                        <button
                          className="meeting-memory-toggle"
                          onClick={() => void toggleMeetingMemory(meeting.id)}
                          aria-expanded={expandedMeetingId === meeting.id}
                        >
                          <span>{expandedMeetingId === meeting.id ? 'Hide meeting memory' : 'Open meeting ledger & timeline'}</span>
                          {meetingMemoryLoadingId === meeting.id
                            ? <LoaderCircle size={14} className="spin" />
                            : <ChevronDown size={14} className={expandedMeetingId === meeting.id ? 'is-rotated' : ''} />}
                        </button>

                        <p>
                          {meeting.transcript_text?.trim()
                            ? meeting.transcript_text.slice(0, 500)
                            : 'No final transcript segments have been saved yet.'}
                        </p>
                      </div>

                      {expandedMeetingId === meeting.id && (
                        <div className="meeting-memory-panel">
                          <div className="meeting-memory-tabs" role="tablist" aria-label={`${meeting.title} memory`}>
                            <button
                              className={meetingMemoryTab[meeting.id] !== 'timeline' ? 'active' : ''}
                              onClick={() => setMeetingMemoryTab(current => ({ ...current, [meeting.id]: 'ledger' }))}
                              role="tab"
                              aria-selected={meetingMemoryTab[meeting.id] !== 'timeline'}
                            ><History size={14} /> Decision ledger</button>
                            <button
                              className={meetingMemoryTab[meeting.id] === 'timeline' ? 'active' : ''}
                              onClick={() => setMeetingMemoryTab(current => ({ ...current, [meeting.id]: 'timeline' }))}
                              role="tab"
                              aria-selected={meetingMemoryTab[meeting.id] === 'timeline'}
                            ><Activity size={14} /> Memory timeline</button>
                            <button
                              className="meeting-memory-refresh"
                              onClick={() => void toggleMeetingMemory(meeting.id, true)}
                              disabled={meetingMemoryLoadingId === meeting.id}
                              title="Refresh this meeting’s ledger and timeline"
                              aria-label="Refresh meeting memory"
                            ><RefreshCw size={14} className={meetingMemoryLoadingId === meeting.id ? 'spin' : ''} /></button>
                          </div>

                          {meetingMemoryLoadingId === meeting.id ? (
                            <div className="meeting-memory-empty"><LoaderCircle size={16} className="spin" /> Loading meeting memory…</div>
                          ) : meetingMemoryTab[meeting.id] === 'timeline' ? (
                            <div className="meeting-memory-events">
                              {(meetingMemory[meeting.id]?.timeline || []).map(event => (
                                <article className="meeting-memory-event" key={`${event.type}-${event.id}`}>
                                  <span className={`timeline-marker marker-${event.type}`} />
                                  <div><small>{event.type} · {formatDate(event.event_at)}</small><strong>{event.title}</strong><p>{event.content}</p></div>
                                </article>
                              ))}
                              {!meetingMemory[meeting.id]?.timeline.length && <p className="meeting-memory-empty">No memory events have been recorded for this meeting yet.</p>}
                            </div>
                          ) : (
                            <div className="meeting-ledger-items">
                              {(meetingMemory[meeting.id]?.decisions || []).map(item => (
                                <article className="meeting-ledger-item" key={item.id}>
                                  <div className="memory-card-top"><span className="memory-type">{item.status === 'planned' ? 'PLAN' : 'DECISION'}</span><span className={`memory-status ${item.status === 'active' ? 'is-active' : item.status === 'planned' ? 'is-planned' : ''}`}>{item.status === 'active' ? 'confirmed' : item.status}</span></div>
                                  <strong>{item.decision}</strong>
                                  {item.rationale?.length > 0 && <p>{item.rationale.join(' · ')}</p>}
                                  <small>Evidence · {item.source}</small>
                                </article>
                              ))}
                              {(meetingMemory[meeting.id]?.actions || []).map(action => (
                                <article className="meeting-ledger-item" key={action.id}>
                                  <div className="memory-card-top"><span className="memory-type">ACTION</span><span className="memory-status">{action.status}</span></div>
                                  <strong>{action.description}</strong>
                                  <small>{action.owner ? `Owner · ${action.owner}` : 'Owner · Unassigned'}{action.due_at ? ` · Due ${formatDate(action.due_at)}` : ''}</small>
                                </article>
                              ))}
                              {!meetingMemory[meeting.id]?.decisions.length && !meetingMemory[meeting.id]?.actions.length && <p className="meeting-memory-empty">No decisions, stated plans, or action items are recorded for this meeting yet.</p>}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </section>

              <div className="dashboard-footnote">
                ECHO starter · Answers are generated from retrieved memories.
                Always verify important decisions against the linked source material.
              </div>
            </>
          )}
        </section>

        <input
          ref={fileInputRef}
          type="file"
          hidden
          multiple
          accept=".pdf,.docx,.txt,.md"
          onChange={e => {
            if (e.target.files) {
              void uploadFiles(e.target.files)
            }
          }}
        />

        {error && (
          <div className="toast error">
            <X size={15} />
            {error}
            <button onClick={() => setError('')}>Dismiss</button>
          </div>
        )}
      </main>
    )
  }

  return (
    <main
      className={`orb-shell ${dragging ? 'is-dragging' : ''} ${
        recording ? 'has-meeting-copilot' : ''
      } ${voiceActive || voiceQuestion || voiceThinking || voiceAnswer ? 'has-ptt-answer' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div
        className={`orb-aura ${
          recording || voiceActive
            ? 'active'
            : uploadComplete
              ? 'success'
              : ''
        }`}
      />

      <button
        className={`echo-orb ${
          recording || voiceActive ? 'is-active' : ''
        } ${uploadComplete ? 'is-success' : ''}`}
        disabled={meetingStarting || meetingStoppingRef.current}
        onClick={() => {
          if (recording) {
            void stopMeeting()
          } else {
            void startMeeting()
          }
        }}
        aria-label={
          recording
            ? 'Stop meeting recording'
            : 'Start meeting recording'
        }
        title={
          recording
            ? 'Stop meeting'
            : meetingStarting
              ? 'Starting meeting'
              : 'Start meeting'
        }
      >
        {uploadComplete ? (
          <Check size={27} className="success-check" />
        ) : meetingStarting ? (
          <LoaderCircle size={27} className="spin" />
        ) : (
          <span className="orb-core">
            <AudioLines size={27} />

            <span className="orb-wave">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </span>
        )}
      </button>

      <div className="orb-caption">
        {uploadComplete
          ? 'SAVED'
          : uploading
            ? 'PROCESSING'
            : meetingStarting
              ? 'CONNECTING'
              : recording
                ? 'RECORDING'
                : voiceActive
                  ? 'LISTENING'
                  : 'ECHO'}
      </div>

      {(recording || meetingStarting) && (
        <section className="meeting-copilot-shell">
          <header className="meeting-copilot-header">
            <div className="meeting-copilot-brand">
              <span className="meeting-copilot-brand-mark"><BrainCircuit size={19} /></span>
              <div>
                <strong>ECHO</strong>
                <small>LIVE MEETING COPILOT</small>
              </div>
            </div>
            <div className="meeting-copilot-actions">
              <span className="meeting-copilot-live"><i /> {meetingStarting ? 'CONNECTING' : 'LIVE'}</span>
              <button className="meeting-copilot-icon-button" onClick={() => void stopMeeting()} title="End meeting recording" aria-label="End meeting recording"><X size={13} /><span>END RECORDING</span></button>
            </div>
          </header>

          <div className="meeting-copilot-context">
            <span className="meeting-copilot-eyebrow">CURRENT CONTEXT</span>
            {meetingInsights?.discussion_summary || meetingInsights?.topics?.length ? (
              <>
                <h2>{meetingInsights.topics?.[0]?.name || 'Meeting progress'}</h2>
                <p>{meetingInsights.discussion_summary || meetingInsights.topics?.[0]?.detail}</p>
              </>
            ) : (
              <>
                <h2>{meetingTranscript.length > 20 ? 'Analysing the discussion' : 'Listening for useful context'}</h2>
                <p>{meetingTranscript.length > 20 ? 'ECHO is summarising the discussion so far.' : 'ECHO will show relevant facts and decisions here. Spoken words are processed privately and are not displayed.'}</p>
              </>
            )}
          </div>

          {meetingInsights?.related_memory && (
            <div className="meeting-copilot-memory">
              <div className="meeting-copilot-section-heading">
                <strong>WHAT HAPPENED EARLIER</strong>
                <small>Related ECHO memory</small>
              </div>
              <article className="meeting-copilot-insight">
                <div className="meeting-copilot-insight-label">
                  <History size={13} /> {meetingInsights.related_memory.source_label}
                </div>
                <strong>{meetingInsights.related_memory.title}</strong>
                <p>{meetingInsights.related_memory.excerpt}</p>
                {meetingInsights.related_memory.date && (
                  <small>Saved {new Date(meetingInsights.related_memory.date).toLocaleDateString()}</small>
                )}
              </article>
            </div>
          )}

          <div className="meeting-copilot-question">
            <p>Need an answer, explanation, or suggestion? Hold Caps Lock and ask ECHO. It will use this live meeting context.</p>
            <div className="meeting-copilot-question-footer">
              <span className="meeting-copilot-shortcut"><kbd>CAPS LOCK</kbd> Hold to ask</span>
              <span className="meeting-copilot-status"><span><i /> Meeting audio active</span>
                <span>Transcript hidden</span></span>
            </div>
          </div>
        </section>
      )}

      {(voiceActive || voiceQuestion || voiceThinking || voiceAnswer) && (
        <section className="ptt-answer-panel">
          <div className="ptt-question" aria-live="polite" aria-atomic="true">
            <span>QUESTION</span>
            <p>{voiceQuestion || (voiceActive ? 'Listening…' : 'Your question will appear here.')}</p>
          </div>
          {voiceThinking ? (
            <div className="ptt-thinking"><LoaderCircle size={14} className="spin" /> Searching memory…</div>
          ) : voiceAnswer ? (
            <div className="ptt-response">
              <span className="ptt-answer-label">ANSWER</span>
              <p>{voiceAnswer}</p>
              <div className="ptt-sources">
                <span>SOURCE</span>
                <small>{voiceAnswerSources.length > 0
                  ? voiceAnswerSources.slice(0, 3).map(formatAnswerSource).join(' · ')
                  : 'No supporting source found in ECHO memory.'}</small>
              </div>
            </div>
          ) : null}
          <button className="ptt-dismiss" onClick={() => { setVoiceQuestion(''); setVoiceAnswer(''); setVoiceAnswerSources([]); setVoiceThinking(false); setVoiceActive(false) }} aria-label="Dismiss answer"> <X size={13} /> </button>
        </section>
      )}

      <div className="orb-hover-menu">
        <button
          onClick={() => fileInputRef.current?.click()}
          title="Upload documents"
          aria-label="Upload documents"
        >
          <UploadCloud size={17} />
        </button>

        <button
          onClick={() => window.echo.openDashboard()}
          title="Open dashboard"
          aria-label="Open dashboard"
        >
          <LayoutDashboard size={17} />
        </button>

        <button
          onClick={() => window.echo.hideWidget()}
          title="Hide ECHO"
          aria-label="Hide ECHO"
        >
          <ChevronDown size={17} />
        </button>
      </div>

      {dragging && (
        <div className="orb-drop-overlay">
          <UploadCloud size={23} />
          <b>DROP TO REMEMBER</b>
        </div>
      )}

      {uploading && (
        <div className="orb-progress">
          <LoaderCircle size={12} className="spin" />
        </div>
      )}

      {error && (
        <button
          className="orb-error"
          onClick={() => setError('')}
          title="Dismiss error"
        >
          {error} ×
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        hidden
        multiple
        accept=".pdf,.docx,.txt,.md"
        onChange={e => {
          if (e.target.files) {
            void uploadFiles(e.target.files)
          }
        }}
      />
    </main>
  )
}

export default App
