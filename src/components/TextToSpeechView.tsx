import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Play,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { IBM_TTS_FORMATS, IBM_TTS_VOICES, SAMPLE_TTS_PROMPTS } from '../data/ibmCatalog';
import type { IbmStatus, TtsHistoryItem } from '../types/speech';

interface TextToSpeechViewProps {
  status: IbmStatus | null;
  history: TtsHistoryItem[];
  onAddHistory: (item: TtsHistoryItem) => void;
  onClearHistory: () => void;
}

export function TextToSpeechView({
  status,
  history,
  onAddHistory,
  onClearHistory,
}: TextToSpeechViewProps) {
  const [text, setText] = useState(SAMPLE_TTS_PROMPTS[0].text);
  const [voice, setVoice] = useState(IBM_TTS_VOICES[0].id);
  const [format, setFormat] = useState(IBM_TTS_FORMATS[0].mime);
  const [engineMode, setEngineMode] = useState<'ibm' | 'browser'>('ibm');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isSpeakingBrowser, setIsSpeakingBrowser] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioMeta, setAudioMeta] = useState<{
    voice: string;
    format: string;
    sizeKb: number;
    durationMs: number;
    ext: string;
  } | null>(null);

  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (status && !status.ttsConfigured) {
      setEngineMode('browser');
    } else if (status && status.ttsConfigured) {
      setEngineMode('ibm');
    }
  }, [status]);

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const replaceAudioUrl = (nextUrl: string | null) => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
    }
    audioUrlRef.current = nextUrl;
    setAudioUrl(nextUrl);
  };

  const handleSynthesizeIbm = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMessage('Enter some text to synthesize.');
      return;
    }

    setErrorMessage(null);
    setIsSynthesizing(true);
    const start = performance.now();

    try {
      const response = await fetch('/api/ibm/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, voice, format }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
          hint?: string;
        } | null;
        throw new Error(
          [payload?.error ?? `Synthesis failed (HTTP ${response.status})`, payload?.hint]
            .filter(Boolean)
            .join(' ')
        );
      }

      const blob = await response.blob();
      const nextUrl = URL.createObjectURL(blob);
      const formatInfo = IBM_TTS_FORMATS.find((f) => f.mime === format) ?? IBM_TTS_FORMATS[0];
      replaceAudioUrl(nextUrl);
      setAudioMeta({
        voice,
        format: formatInfo.label,
        sizeKb: Math.max(1, Math.round(blob.size / 1024)),
        durationMs: Math.round(performance.now() - start),
        ext: formatInfo.ext,
      });

      onAddHistory({
        id: `tts_${Date.now()}`,
        text: trimmed,
        voice,
        format: formatInfo.ext.toUpperCase(),
        source: 'ibm_watson',
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to synthesize speech.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleBrowserPreview = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMessage('Enter some text to preview.');
      return;
    }
    if (!('speechSynthesis' in window)) {
      setErrorMessage('Your browser does not support Web Speech synthesis.');
      return;
    }

    setErrorMessage(null);
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(trimmed);
    const selectedVoiceObj = IBM_TTS_VOICES.find((v) => v.id === voice);
    const langPrefix = selectedVoiceObj ? selectedVoiceObj.id.split('_')[0] : 'en-US';
    utterance.lang = langPrefix;
    const match = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()));
    if (match) utterance.voice = match;

    utterance.onstart = () => setIsSpeakingBrowser(true);
    utterance.onend = () => setIsSpeakingBrowser(false);
    utterance.onerror = () => {
      setIsSpeakingBrowser(false);
      setErrorMessage('Browser speech playback failed.');
    };

    window.speechSynthesis.speak(utterance);
    onAddHistory({
      id: `tts_${Date.now()}`,
      text: trimmed,
      voice,
      format: 'Web Audio',
      source: 'browser_preview',
      createdAt: new Date().toISOString(),
    });
  };

  const handleStopBrowser = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeakingBrowser(false);
  };

  const handleSubmit = () => {
    if (engineMode === 'ibm') {
      void handleSynthesizeIbm();
    } else {
      handleBrowserPreview();
    }
  };

  const charCount = text.length;

  return (
    <div className="max-w-6xl mx-auto w-full px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Text to Speech
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Convert text into natural speech via IBM Watson V3 neural voices, or test instantly with browser speech preview.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto" role="group" aria-label="Synthesis engine">
          <button
            type="button"
            onClick={() => setEngineMode('ibm')}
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

      {engineMode === 'ibm' && status && !status.ttsConfigured && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 flex items-start justify-between gap-4 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">IBM Text to Speech credentials not configured</p>
              <p className="text-xs text-amber-900/80 mt-0.5">
                Set <span className="font-mono">IBM_TTS_API_KEY</span> and <span className="font-mono">IBM_TTS_URL</span> in your server environment to call the live IBM Watson API, or switch to Browser Preview.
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
        {/* Main Composer */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="tts-input" className="text-sm font-semibold text-slate-900">
              Script to Synthesize
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {SAMPLE_TTS_PROMPTS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setText(sample.text)}
                  className="text-xs font-medium text-slate-600 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-50 transition-colors whitespace-nowrap"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <textarea
              id="tts-input"
              rows={7}
              maxLength={5000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type or paste the text you want IBM Watson to speak..."
              className="w-full px-3.5 py-3 text-sm leading-relaxed text-slate-900 bg-slate-50/40 border border-slate-200 rounded-md focus:bg-white focus:border-blue-600 focus:outline-none transition-colors"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>{engineMode === 'ibm' ? 'Sent via POST /api/ibm/tts' : 'Played locally via Web Speech API'}</span>
              <span className="font-mono tabular-nums">{charCount} / 5,000 chars</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tts-voice" className="block text-xs font-medium text-slate-700 mb-1.5">
                Voice Profile
              </label>
              <select
                id="tts-voice"
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {IBM_TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} · {v.language}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tts-format" className="block text-xs font-medium text-slate-700 mb-1.5">
                Audio Output Format
              </label>
              <select
                id="tts-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                disabled={engineMode === 'browser'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md disabled:bg-slate-50 disabled:text-slate-500 focus:border-blue-600 focus:outline-none"
              >
                {IBM_TTS_FORMATS.map((f) => (
                  <option key={f.mime} value={f.mime}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSynthesizing || !text.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
            >
              {engineMode === 'ibm' ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              {isSynthesizing
                ? 'Synthesizing...'
                : engineMode === 'ibm'
                ? 'Synthesize with IBM Watson'
                : 'Play Browser Preview'}
            </button>

            {engineMode === 'browser' && isSpeakingBrowser && (
              <button
                type="button"
                onClick={handleStopBrowser}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" />
                Stop
              </button>
            )}
          </div>

          {/* Generated Audio Player */}
          {audioUrl && audioMeta && (
            <div className="pt-5 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Audio generated via IBM Watson
                </span>
                <span className="text-slate-500 font-mono tabular-nums">
                  {audioMeta.voice} · {audioMeta.sizeKb} KB · {audioMeta.durationMs} ms
                </span>
              </div>

              <audio controls src={audioUrl} className="w-full" />

              <div className="flex justify-end">
                <a
                  href={audioUrl}
                  download={`watson-tts-${Date.now()}.${audioMeta.ext}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .{audioMeta.ext}
                </a>
              </div>
            </div>
          )}
        </section>

        {/* Recent Syntheses */}
        <aside className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Recent Outputs</h2>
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
              Synthesized phrases will appear here so you can reload them quickly.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => {
                      setText(item.text);
                      setVoice(item.voice);
                    }}
                    className="w-full text-left group"
                  >
                    <p className="text-xs text-slate-800 line-clamp-2 group-hover:text-blue-700 transition-colors">
                      {item.text}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      {item.source === 'ibm_watson' ? 'IBM Watson' : 'Browser'} · {item.format} ·{' '}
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
