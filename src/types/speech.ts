export type ActiveView = 'tts' | 'stt' | 'guide';

export interface IbmStatus {
  ttsConfigured: boolean;
  sttConfigured: boolean;
  ttsUrlValid: boolean;
  sttUrlValid: boolean;
  ttsRegion: string | null;
  sttRegion: string | null;
}

export interface TtsVoiceOption {
  id: string;
  label: string;
  language: string;
  gender: 'Male' | 'Female';
}

export interface TtsFormatOption {
  mime: string;
  label: string;
  ext: string;
}

export interface SttModelOption {
  id: string;
  label: string;
  language: string;
  domain: string;
}

export interface SttWordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface SttResult {
  transcript: string;
  confidence: number | null;
  model: string;
  source: 'ibm_watson' | 'browser_preview';
  timestamps: SttWordTimestamp[];
  durationMs: number;
  fileName?: string;
}

export interface TtsHistoryItem {
  id: string;
  text: string;
  voice: string;
  format: string;
  source: 'ibm_watson' | 'browser_preview';
  createdAt: string;
}

export interface SttHistoryItem {
  id: string;
  transcript: string;
  model: string;
  confidence: number | null;
  source: 'ibm_watson' | 'browser_preview';
  createdAt: string;
}
