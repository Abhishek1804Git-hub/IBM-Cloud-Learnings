import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Mic,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { IBM_STT_MODELS } from '../data/ibmCatalog';
import type { IbmStatus, SttHistoryItem, SttResult } from '../types/speech';

interface SpeechToTextViewProps {
  status: IbmStatus | null;
  history: SttHistoryItem[];
  onAddHistory: (item: SttHistoryItem) => void;
  onClearHistory: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function SpeechToTextView({
  status,
  history,
  onAddHistory,
  onClearHistory,
}: SpeechToTextViewProps) {
  const [model, setModel] = useState(IBM_STT_MODELS[0].id);
  const [timestamps, setTimestamps] = useState(true);
  const [smartFormatting, setSmartFormatting] = useState(true);
  const [engineMode, setEngineMode] = useState<'ibm' | 'browser'>('ibm');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<SttResult | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (status && !status.sttConfigured) {
      setEngineMode('browser');
    } else if (status && status.sttConfigured) {
      setEngineMode('ibm');
    }
  }, [status]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      recognitionRef.current?.stop();
    };
  }, []);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const transcribeBlobWithIbm = async (audioBlob: Blob, fileName?: string) => {
    setIsTranscribing(true);
    setErrorMessage(null);
    const start = performance.now();

    const rawMime = (audioBlob.type || 'audio/wav').split(';')[0].trim().toLowerCase();
    const contentType = rawMime === 'audio/x-wav' ? 'audio/wav' : rawMime;
    const query = new URLSearchParams({
      model,
      timestamps: String(timestamps),
      smartFormatting: String(smartFormatting),
    });

    try {
      const response = await fetch(`/api/ibm/stt?${query.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body: audioBlob,
      });

      const payload = (await response.json().catch(() => null)) as {
        transcript?: string;
        confidence?: number | null;
        model?: string;
        timestamps?: Array<{ word: string; start: number; end: number }>;
        error?: string;
        hint?: string;
      } | null;

      if (!response.ok) {
        throw new Error(
          [payload?.error ?? `Transcription failed (HTTP ${response.status})`, payload?.hint]
            .filter(Boolean)
            .join(' ')
        );
      }

      const transcript = payload?.transcript?.trim() ?? '';
      const sttResult: SttResult = {
        transcript,
        confidence: typeof payload?.confidence === 'number' ? payload.confidence : null,
        model: payload?.model ?? model,
        source: 'ibm_watson',
        timestamps: Array.isArray(payload?.timestamps) ? payload.timestamps : [],
        durationMs: Math.round(performance.now() - start),
        fileName,
      };
      setResult(sttResult);

      if (transcript) {
        onAddHistory({
          id: `stt_${Date.now()}`,
          transcript,
          model: sttResult.model,
          confidence: sttResult.confidence,
          source: 'ibm_watson',
          createdAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to transcribe audio.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('Audio file exceeds the 10 MB upload limit.');
      return;
    }

    if (engineMode !== 'ibm') {
      setErrorMessage('File transcription requires IBM Watson API mode with server credentials.');
      return;
    }

    await transcribeBlobWithIbm(file, file.name);
  };

  const startIbmMicRecording = async () => {
    setErrorMessage(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMessage('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
        ? 'audio/ogg;codecs=opus'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stopTimer();
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setIsRecording(false);
        const blobType = recorder.mimeType || 'audio/webm';
        const recordedBlob = new Blob(chunksRef.current, { type: blobType });
        if (recordedBlob.size > 0) {
          void transcribeBlobWithIbm(recordedBlob, 'microphone-recording');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Microphone permission was denied.'
      );
    }
  };

  const startBrowserRecognition = () => {
    setErrorMessage(null);
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorMessage(
        'Live browser speech recognition is not supported in this browser. Try Chrome/Edge or configure IBM Watson credentials.'
      );
      return;
    }

    const start = performance.now();
    const recognition = new Ctor();
    const selectedModel = IBM_STT_MODELS.find((m) => m.id === model);
    recognition.lang = selectedModel?.language ?? 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;

    let latestFinal = '';
    let latestConfidence: number | null = null;

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res.isFinal) {
          finalChunk += `${res[0].transcript} `;
          if (typeof res[0].confidence === 'number' && res[0].confidence > 0) {
            latestConfidence = res[0].confidence;
          }
        } else {
          interimChunk += res[0].transcript;
        }
      }
      latestFinal = finalChunk.trim();
      setResult({
        transcript: `${finalChunk}${interimChunk}`.trim(),
        confidence: latestConfidence,
        model: recognition.lang,
        source: 'browser_preview',
        timestamps: [],
        durationMs: Math.round(performance.now() - start),
      });
    };

    recognition.onerror = (ev) => {
      setErrorMessage(`Browser recognition error: ${ev.error}`);
      stopTimer();
      setIsRecording(false);
    };

    recognition.onend = () => {
      stopTimer();
      setIsRecording(false);
      if (latestFinal) {
        onAddHistory({
          id: `stt_${Date.now()}`,
          transcript: latestFinal,
          model: recognition.lang,
          confidence: latestConfidence,
          source: 'browser_preview',
          createdAt: new Date().toISOString(),
        });
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
    setRecordingSeconds(0);
    timerRef.current = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      if (engineMode === 'ibm') {
        mediaRecorderRef.current?.stop();
      } else {
        recognitionRef.current?.stop();
      }
      return;
    }

    if (engineMode === 'ibm') {
      void startIbmMicRecording();
    } else {
      startBrowserRecognition();
    }
  };

  const handleCopyTranscript = async () => {
    if (!result?.transcript) return;
    try {
      await navigator.clipboard.writeText(result.transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-6xl mx-auto w-full px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Speech to Text
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Transcribe microphone audio or uploaded recordings using IBM Watson Speech to Text models, or test live with browser speech preview.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto" role="group" aria-label="Recognition engine">
          <button
            type="button"
            onClick={() => setEngineMode('ibm')}
            disabled={isRecording}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              engineMode === 'ibm'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            IBM Watson API
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('browser')}
            disabled={isRecording}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              engineMode === 'browser'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Browser Preview
          </button>
        </div>
      </div>

      {engineMode === 'ibm' && status && !status.sttConfigured && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 flex items-start justify-between gap-4 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">IBM Speech to Text credentials not configured</p>
              <p className="text-xs text-amber-900/80 mt-0.5">
                Set <span className="font-mono">IBM_STT_API_KEY</span> and <span className="font-mono">IBM_STT_URL</span> on the server to transcribe files and recordings via IBM Watson, or switch to Browser Preview.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEngineMode('browser')}
            className="text-xs font-medium text-amber-900 underline underline-offset-2 whitespace-nowrap shrink-0"
          >
            Use Browser Preview
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="stt-model" className="block text-xs font-medium text-slate-700 mb-1.5">
                Acoustic Model
              </label>
              <select
                id="stt-model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                disabled={isRecording}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {IBM_STT_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} · {m.domain}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={timestamps}
                  onChange={(e) => setTimestamps(e.target.checked)}
                  disabled={engineMode === 'browser'}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Include word-level timestamps
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smartFormatting}
                  onChange={(e) => setSmartFormatting(e.target.checked)}
                  disabled={engineMode === 'browser'}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Enable smart formatting (numbers & dates)
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleToggleRecording}
              disabled={isTranscribing}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-50 ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {isRecording ? `Stop Recording (${formatTimer(recordingSeconds)})` : 'Start Microphone'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/wav,audio/mpeg,audio/mp3,audio/flac,audio/ogg,audio/webm"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording || isTranscribing || engineMode !== 'ibm'}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              {isTranscribing ? 'Transcribing...' : 'Upload Audio File'}
            </button>

            <span className="text-xs text-slate-500">
              WAV, MP3, FLAC, OGG, or WebM · max 10 MB
            </span>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Transcript Output */}
          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-slate-700">
                {result ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {result.source === 'ibm_watson' ? 'IBM Watson transcript' : 'Browser preview transcript'}
                  </span>
                ) : (
                  'Transcript Output'
                )}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
                {result?.confidence !== null && result?.confidence !== undefined && (
                  <span>Confidence {(result.confidence * 100).toFixed(1)}%</span>
                )}
                {result && (
                  <button
                    type="button"
                    onClick={handleCopyTranscript}
                    className="inline-flex items-center gap-1 font-sans font-medium text-slate-700 hover:text-slate-900"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="min-h-[140px] p-4 bg-slate-50/70 border border-slate-200 rounded-md text-sm leading-relaxed text-slate-900 whitespace-pre-wrap">
              {isTranscribing
                ? 'Sending audio to IBM Watson Speech to Text...'
                : result?.transcript ||
                  'Record from your microphone or upload an audio file to see the transcribed text here.'}
            </div>

            {result && result.timestamps.length > 0 && (
              <div className="pt-2">
                <div className="text-xs font-medium text-slate-600 mb-2">
                  Word Timestamps ({result.timestamps.length})
                </div>
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-1.5 px-3 font-medium">Word</th>
                        <th className="py-1.5 px-3 font-medium text-right">Start (s)</th>
                        <th className="py-1.5 px-3 font-medium text-right">End (s)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {result.timestamps.map((entry, idx) => (
                        <tr key={`${entry.word}_${idx}`}>
                          <td className="py-1.5 px-3 font-sans text-slate-900">{entry.word}</td>
                          <td className="py-1.5 px-3 text-right text-slate-600">
                            {entry.start.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-3 text-right text-slate-600">
                            {entry.end.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Transcription History */}
        <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Recent Transcripts</h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Completed transcripts will appear here for quick review.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() =>
                      setResult({
                        transcript: item.transcript,
                        confidence: item.confidence,
                        model: item.model,
                        source: item.source,
                        timestamps: [],
                        durationMs: 0,
                      })
                    }
                    className="w-full text-left group"
                  >
                    <p className="text-xs text-slate-800 line-clamp-3 group-hover:text-blue-700 transition-colors">
                      {item.transcript}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      {item.source === 'ibm_watson' ? 'IBM Watson' : 'Browser'} ·{' '}
                      {new Date(item.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
