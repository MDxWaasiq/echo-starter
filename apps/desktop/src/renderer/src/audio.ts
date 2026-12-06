
export type TranscriptEvent = {
  type: string
  text?: string
  is_final?: boolean
  speech_final?: boolean
  message?: string
}

// All transcription traffic goes to the deployed Railway API.
const API_BASE = 'https://echo-api-production-11e9716f.up.railway.app'

const WS_BASE = API_BASE.replace(/^http/, 'ws')

export type AudioSources = {
  mic: MediaStream
  desktop: MediaStream | null
}

export async function requestAudioSources(
  includeSystemAudio: boolean,
): Promise<AudioSources> {
  const micPromise = navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
    },
  })

  const desktopPromise = includeSystemAudio
    ? navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      })
    : Promise.resolve(null)

  const [micResult, desktopResult] = await Promise.allSettled([
    micPromise,
    desktopPromise,
  ])

  if (micResult.status === 'rejected') {
    if (desktopResult.status === 'fulfilled' && desktopResult.value) {
      desktopResult.value.getTracks().forEach(track => track.stop())
    }

    throw new Error(
      `Microphone access failed: ${String(micResult.reason)}`,
    )
  }

  const mic = micResult.value

  if (desktopResult.status === 'rejected') {
    mic.getTracks().forEach(track => track.stop())

    throw new Error(
      `System audio access failed: ${String(desktopResult.reason)}`,
    )
  }

  const desktop = desktopResult.value

  if (desktop) {
    desktop.getVideoTracks().forEach(track => track.stop())

    if (desktop.getAudioTracks().length === 0) {
      mic.getTracks().forEach(track => track.stop())
      desktop.getTracks().forEach(track => track.stop())

      throw new Error(
        'Windows did not provide system audio. Try microphone-only recording or check Windows/Electron loopback permissions.',
      )
    }
  }

  return { mic, desktop }
}

export function releaseAudioSources(sources: AudioSources) {
  sources.mic.getTracks().forEach(track => track.stop())
  sources.desktop?.getTracks().forEach(track => track.stop())
}

type CaptureOptions = {
  meetingId?: string
  includeSystemAudio: boolean
  mediaSources?: AudioSources
  onTranscript: (event: TranscriptEvent) => void
  onStatus: (message: string) => void
}

function floatToPcm16(
  input: Float32Array,
  inputRate: number,
  targetRate = 16000,
): ArrayBuffer {
  let samples = input

  if (inputRate !== targetRate) {
    const ratio = inputRate / targetRate
    const length = Math.floor(input.length / ratio)
    const output = new Float32Array(length)

    for (let i = 0; i < length; i++) {
      const start = Math.floor(i * ratio)
      const end = Math.min(
        Math.floor((i + 1) * ratio),
        input.length,
      )

      let total = 0

      for (let j = start; j < end; j++) {
        total += input[j]
      }

      output[i] = total / Math.max(1, end - start)
    }

    samples = output
  }

  const buffer = new ArrayBuffer(samples.length * 2)
  const view = new DataView(buffer)

  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]))

    view.setInt16(
      i * 2,
      value < 0 ? value * 0x8000 : value * 0x7fff,
      true,
    )
  }

  return buffer
}

function waitForSocketOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve()
      return
    }

    if (ws.readyState !== WebSocket.CONNECTING) {
      reject(new Error('Transcription WebSocket is not available.'))
      return
    }

    const timeout = window.setTimeout(() => {
      cleanup()
      reject(
        new Error(
          'Connection timed out. Check that the ECHO API and Deepgram connection are available.',
        ),
      )
    }, 35000)

    const cleanup = () => {
      window.clearTimeout(timeout)
      ws.removeEventListener('open', handleOpen)
      ws.removeEventListener('error', handleError)
      ws.removeEventListener('close', handleClose)
    }

    const handleOpen = () => {
      cleanup()
      resolve()
    }

    const handleError = () => {
      cleanup()
      reject(
        new Error(
          'Could not connect to the cloud ECHO API. Check your internet connection and the Railway service.',
        ),
      )
    }

    const handleClose = () => {
      cleanup()
      reject(
        new Error(
          'The transcription connection closed before opening.',
        ),
      )
    }

    ws.addEventListener('open', handleOpen, { once: true })
    ws.addEventListener('error', handleError, { once: true })
    ws.addEventListener('close', handleClose, { once: true })
  })
}

export async function startAudioCapture(options: CaptureOptions) {
  const mediaSources =
    options.mediaSources ??
    (await requestAudioSources(options.includeSystemAudio))

  const { mic, desktop } = mediaSources

  let audioContext: AudioContext | null = null
  let processor: ScriptProcessorNode | null = null
  let mixer: GainNode | null = null
  let micSource: MediaStreamAudioSourceNode | null = null
  let micGain: GainNode | null = null
  let desktopSource: MediaStreamAudioSourceNode | null = null
  let desktopGain: GainNode | null = null
  let ws: WebSocket | null = null

  let stopped = false
  let deepgramReady = false

  let chunksSent = 0
  let chunksDropped = 0

  // Buffer audio while the WebSocket and Deepgram connect.
  // Each chunk is approximately 256 ms at 16 kHz.
  const pendingAudio: ArrayBuffer[] = []
  const MAX_PENDING_CHUNKS = 120

  let statusWarnings = 0

  const cleanupTracks = () => {
    mic.getTracks().forEach(track => track.stop())
    desktop?.getTracks().forEach(track => track.stop())
  }

  const cleanupAudioGraph = async () => {
    if (processor) {
      processor.onaudioprocess = null
    }

    try {
      processor?.disconnect()
      mixer?.disconnect()
      micSource?.disconnect()
      micGain?.disconnect()
      desktopSource?.disconnect()
      desktopGain?.disconnect()
    } catch {
      // Audio nodes may already be disconnected.
    }

    if (audioContext && audioContext.state !== 'closed') {
      try {
        await audioContext.close()
      } catch {
        // Ignore an already-closed audio context.
      }
    }
  }

  try {
    // Start the audio engine BEFORE waiting for Deepgram.
    audioContext = new AudioContext({
      sampleRate: 16000,
      latencyHint: 'interactive',
    })

    await audioContext.resume()

    if (audioContext.state !== 'running') {
      throw new Error(
        'The audio engine did not start. Check microphone permissions and try again.',
      )
    }

    mixer = audioContext.createGain()
    mixer.gain.value = 1

    processor = audioContext.createScriptProcessor(
      4096,
      1,
      1,
    )

    // Microphone input.
    micSource = audioContext.createMediaStreamSource(mic)
    micGain = audioContext.createGain()
    micGain.gain.value = desktop ? 0.7 : 1

    micSource.connect(micGain)
    micGain.connect(mixer)

    // Desktop/system audio input.
    if (desktop && desktop.getAudioTracks().length > 0) {
      const desktopAudioOnly = new MediaStream(
        desktop.getAudioTracks(),
      )

      desktopSource =
        audioContext.createMediaStreamSource(desktopAudioOnly)

      desktopGain = audioContext.createGain()
      desktopGain.gain.value = 0.7

      desktopSource.connect(desktopGain)
      desktopGain.connect(mixer)
    }

    mixer.connect(processor)
    processor.connect(audioContext.destination)

    // Audio is now captured immediately, even before the server is ready.
    const sendOrQueue = (pcm: ArrayBuffer) => {
      if (stopped) return

      if (
        deepgramReady &&
        ws?.readyState === WebSocket.OPEN
      ) {
        if (ws.bufferedAmount > 1000000) {
          chunksDropped++

          if (statusWarnings < 3) {
            statusWarnings++

            options.onStatus(
              'The audio connection is falling behind. Check your network.',
            )
          }

          return
        }

        try {
          ws.send(pcm)
          chunksSent++
        } catch {
          chunksDropped++
        }

        return
      }

      if (pendingAudio.length >= MAX_PENDING_CHUNKS) {
        pendingAudio.shift()
        chunksDropped++
      }

      pendingAudio.push(pcm)
    }

    processor.onaudioprocess = event => {
      if (stopped || !audioContext) return

      const input = event.inputBuffer.getChannelData(0)

      const pcm = floatToPcm16(
        input,
        audioContext.sampleRate,
      )

      sendOrQueue(pcm)

      event.outputBuffer.getChannelData(0).fill(0)
    }

    options.onStatus(
      desktop
        ? 'Microphone and system audio captured. Connecting transcription...'
        : 'Microphone captured. Connecting transcription...',
    )

    // Connect to the transcription server.
    const meetingQuery = options.meetingId
      ? `?meeting_id=${encodeURIComponent(options.meetingId)}`
      : ''

    ws = new WebSocket(
      `${WS_BASE}/ws/transcribe${meetingQuery}`,
    )

    ws.binaryType = 'arraybuffer'

    // Attach the message listener ONCE and keep it for the
    // entire recording, including after the connected event.
    const handleMessage = (message: MessageEvent) => {
      let event: TranscriptEvent

      try {
        event = JSON.parse(String(message.data)) as TranscriptEvent
      } catch {
        return
      }

      if (event.type === 'connected') {
        if (deepgramReady) return

        deepgramReady = true

        // Send all audio captured during connection setup.
        while (
          pendingAudio.length > 0 &&
          ws?.readyState === WebSocket.OPEN
        ) {
          const chunk = pendingAudio.shift()

          if (!chunk) continue

          try {
            ws.send(chunk)
            chunksSent++
          } catch {
            chunksDropped++
          }
        }

        options.onStatus(
          desktop
            ? 'Recording: microphone and system audio.'
            : 'Recording: microphone.',
        )

        return
      }

      if (event.type === 'error') {
        options.onStatus(
          event.message || 'Deepgram transcription error.',
        )

        return
      }

      // Forward live, interim and final transcript events.
      options.onTranscript(event)
    }

    ws.addEventListener('message', handleMessage)

    await waitForSocketOpen(ws)

    // Wait for the backend to confirm Deepgram is connected.
    await new Promise<void>((resolve, reject) => {
      let settled = false

      const timeout = window.setTimeout(() => {
        finish(
          new Error(
            'The API connected, but Deepgram did not become ready in time.',
          ),
        )
      }, 35000)

      const finish = (error?: Error) => {
        if (settled) return

        settled = true
        window.clearTimeout(timeout)

        ws?.removeEventListener('close', handleClose)

        if (error) reject(error)
        else resolve()
      }

      const handleClose = () => {
        finish(
          new Error(
            'The transcription connection closed before Deepgram was ready.',
          ),
        )
      }

      ws?.addEventListener('close', handleClose, { once: true })

      // The persistent message handler sets deepgramReady.
      const checkReady = () => {
        if (deepgramReady) {
          finish()
          return
        }

        if (stopped) {
          finish(new Error('Recording was stopped during connection.'))
          return
        }

        checkTimer = window.setTimeout(checkReady, 50)
      }

      let checkTimer = window.setTimeout(checkReady, 50)
    })

    const onTrackEnded = () => {
      options.onStatus(
        'An audio source stopped. Check microphone or system-audio permissions.',
      )
    }

    mic.getAudioTracks().forEach(track => {
      track.addEventListener('ended', onTrackEnded)
    })

    desktop?.getAudioTracks().forEach(track => {
      track.addEventListener('ended', onTrackEnded)
    })

    let stopPromise: Promise<void> | null = null

    return {
      stop: async () => {
        if (stopPromise) return stopPromise

        stopPromise = (async () => {
          if (stopped) return

          stopped = true

          // Stop generating new audio chunks.
          if (processor) {
            processor.onaudioprocess = null
          }

          // Disconnect processing before releasing the devices.
          await cleanupAudioGraph()

          mic.getAudioTracks().forEach(track => {
            track.removeEventListener('ended', onTrackEnded)
          })

          desktop?.getAudioTracks().forEach(track => {
            track.removeEventListener('ended', onTrackEnded)
          })

          cleanupTracks()

          pendingAudio.length = 0

          // Ask the backend to flush Deepgram's final transcript.
          if (ws?.readyState === WebSocket.OPEN) {
            await new Promise<void>(resolve => {
              let finished = false

              const finish = () => {
                if (finished) return

                finished = true
                window.clearTimeout(timeout)
                ws?.removeEventListener('close', finish)

                resolve()
              }

              const timeout = window.setTimeout(() => {
                try {
                  ws?.close()
                } catch {
                  // Ignore socket shutdown errors.
                }

                finish()
              }, 4000)

              ws?.addEventListener(
                'close',
                finish,
                { once: true },
              )

              try {
                ws?.send(
                  JSON.stringify({ type: 'close' }),
                )
              } catch {
                finish()
              }
            })
          } else if (
            ws &&
            ws.readyState !== WebSocket.CLOSED
          ) {
            ws.close()
          }

          ws?.removeEventListener('message', handleMessage)

          options.onStatus(
            `Recording stopped. Sent ${chunksSent} audio chunks` +
              (chunksDropped
                ? `; ${chunksDropped} chunks could not be sent.`
                : '.'),
          )
        })()

        return stopPromise
      },
    }
  } catch (error) {
    stopped = true

    await cleanupAudioGraph()
    cleanupTracks()

    try {
      ws?.close()
    } catch {
      // Ignore cleanup errors.
    }

    throw error
  }
}
