import type { SttModelOption, TtsFormatOption, TtsVoiceOption } from '../types/speech';

export const IBM_TTS_VOICES: TtsVoiceOption[] = [
  { id: 'en-US_MichaelV3Voice', label: 'Michael (V3 Neural)', language: 'English (US)', gender: 'Male' },
  { id: 'en-US_AllisonV3Voice', label: 'Allison (V3 Neural)', language: 'English (US)', gender: 'Female' },
  { id: 'en-US_LisaV3Voice', label: 'Lisa (V3 Neural)', language: 'English (US)', gender: 'Female' },
  { id: 'en-US_OliviaV3Voice', label: 'Olivia (V3 Neural)', language: 'English (US)', gender: 'Female' },
  { id: 'en-US_KevinV3Voice', label: 'Kevin (V3 Neural)', language: 'English (US)', gender: 'Male' },
  { id: 'en-US_EmilyV3Voice', label: 'Emily (V3 Neural)', language: 'English (US)', gender: 'Female' },
  { id: 'en-GB_CharlotteV3Voice', label: 'Charlotte (V3 Neural)', language: 'English (UK)', gender: 'Female' },
  { id: 'en-GB_JamesV3Voice', label: 'James (V3 Neural)', language: 'English (UK)', gender: 'Male' },
  { id: 'en-GB_KateV3Voice', label: 'Kate (V3 Neural)', language: 'English (UK)', gender: 'Female' },
  { id: 'es-ES_EnriqueV3Voice', label: 'Enrique (V3 Neural)', language: 'Spanish (ES)', gender: 'Male' },
  { id: 'fr-FR_ReneeV3Voice', label: 'Renee (V3 Neural)', language: 'French (FR)', gender: 'Female' },
  { id: 'de-DE_BirgitV3Voice', label: 'Birgit (V3 Neural)', language: 'German (DE)', gender: 'Female' },
  { id: 'ja-JP_EmiV3Voice', label: 'Emi (V3 Neural)', language: 'Japanese (JP)', gender: 'Female' },
];

export const IBM_TTS_FORMATS: TtsFormatOption[] = [
  { mime: 'audio/wav', label: 'WAV (Uncompressed)', ext: 'wav' },
  { mime: 'audio/mp3', label: 'MP3 (Compressed)', ext: 'mp3' },
  { mime: 'audio/ogg;codecs=opus', label: 'OGG Opus', ext: 'ogg' },
];

export const IBM_STT_MODELS: SttModelOption[] = [
  { id: 'en-US_BroadbandModel', label: 'US English Broadband', language: 'en-US', domain: 'General (16 kHz+)' },
  { id: 'en-US_Multimedia', label: 'US English Multimedia', language: 'en-US', domain: 'Podcasts & video' },
  { id: 'en-US_Telephony', label: 'US English Telephony', language: 'en-US', domain: 'Calls (8 kHz)' },
  { id: 'en-GB_BroadbandModel', label: 'UK English Broadband', language: 'en-GB', domain: 'General (16 kHz+)' },
  { id: 'en-GB_Multimedia', label: 'UK English Multimedia', language: 'en-GB', domain: 'Media audio' },
  { id: 'es-ES_BroadbandModel', label: 'Spanish Broadband', language: 'es-ES', domain: 'General (16 kHz+)' },
  { id: 'fr-FR_BroadbandModel', label: 'French Broadband', language: 'fr-FR', domain: 'General (16 kHz+)' },
  { id: 'de-DE_BroadbandModel', label: 'German Broadband', language: 'de-DE', domain: 'General (16 kHz+)' },
  { id: 'ja-JP_BroadbandModel', label: 'Japanese Broadband', language: 'ja-JP', domain: 'General (16 kHz+)' },
];

export const SAMPLE_TTS_PROMPTS: Array<{ label: string; text: string }> = [
  {
    label: 'Cloud Greeting',
    text: 'Welcome to IBM Watson Speech Lab. This audio sample was synthesized from text through a secure server-side proxy.',
  },
  {
    label: 'Status Update',
    text: 'Deployment completed at 14:32 UTC with zero errors. All voice synthesis and transcription routes are responding normally.',
  },
  {
    label: 'Customer Support',
    text: 'Thank you for calling support. Please state your order number after the tone so we can look up your shipment.',
  },
];
