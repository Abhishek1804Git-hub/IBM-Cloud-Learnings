import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { TextToSpeechView } from './components/TextToSpeechView';
import { SpeechToTextView } from './components/SpeechToTextView';
import { IntegrationGuideView } from './components/IntegrationGuideView';
import type {
  ActiveView,
  IbmStatus,
  SttHistoryItem,
  TtsHistoryItem,
} from './types/speech';

const STORAGE_KEYS = {
  ttsHistory: 'ibm_speech_lab_tts_history_v1',
  sttHistory: 'ibm_speech_lab_stt_history_v1',
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('tts');
  const [status, setStatus] = useState<IbmStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [ttsHistory, setTtsHistory] = useState<TtsHistoryItem[]>(() =>
    loadStored(STORAGE_KEYS.ttsHistory, [])
  );
  const [sttHistory, setSttHistory] = useState<SttHistoryItem[]>(() =>
    loadStored(STORAGE_KEYS.sttHistory, [])
  );

  const checkStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const response = await fetch('/api/ibm/status');
      if (response.ok) {
        const data = (await response.json()) as IbmStatus;
        setStatus(data);
      }
    } catch {
      setStatus({
        ttsConfigured: false,
        sttConfigured: false,
        ttsUrlValid: false,
        sttUrlValid: false,
        ttsRegion: null,
        sttRegion: null,
      });
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ttsHistory, JSON.stringify(ttsHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [ttsHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sttHistory, JSON.stringify(sttHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [sttHistory]);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'tts', label: 'Text to Speech' },
    { id: 'stt', label: 'Speech to Text' },
    { id: 'guide', label: 'Integration Guide' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-zone top navigation bar */}
      <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => setActiveView('tts')}
          className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Watson Speech Lab
        </button>

        <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto" aria-label="Primary">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-blue-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => void checkStatus()}
            disabled={checkingStatus}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
            Check API
          </button>
        </div>
      </header>

      <main className="flex-1">
        {activeView === 'tts' && (
          <TextToSpeechView
            status={status}
            history={ttsHistory}
            onAddHistory={(item) => setTtsHistory((prev) => [item, ...prev].slice(0, 12))}
            onClearHistory={() => setTtsHistory([])}
          />
        )}

        {activeView === 'stt' && (
          <SpeechToTextView
            status={status}
            history={sttHistory}
            onAddHistory={(item) => setSttHistory((prev) => [item, ...prev].slice(0, 12))}
            onClearHistory={() => setSttHistory([])}
          />
        )}

        {activeView === 'guide' && <IntegrationGuideView status={status} />}
      </main>
    </div>
  );
}
