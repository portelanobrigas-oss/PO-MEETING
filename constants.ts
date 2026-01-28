
import { Language, VoiceOption } from "./types";

export const SUPPORTED_LANGUAGES: Language[] = [
  { code: 'pt-BR', name: 'Português (BR)', flag: '🇧🇷' },
  { code: 'en-US', name: 'English', flag: '🇺🇸' },
  { code: 'es-ES', name: 'Español', flag: '🇪🇸' },
  { code: 'fr-FR', name: 'Français', flag: '🇫🇷' },
  { code: 'de-DE', name: 'Deutsch', flag: '🇩🇪' },
  { code: 'it-IT', name: 'Italiano', flag: '🇮🇹' },
  { code: 'ja-JP', name: '日本語', flag: '🇯🇵' },
  { code: 'ko-KR', name: '한국어', flag: '🇰🇷' },
  { code: 'zh-CN', name: '中文 (Mandarin)', flag: '🇨🇳' },
  { code: 'ar-SA', name: 'العربية', flag: '🇸🇦' },
  { code: 'ru-RU', name: 'Русский', flag: '🇷🇺' },
  { code: 'hi-IN', name: 'हिन्दी', flag: '🇮🇳' },
];

export const MODEL_NAME = 'gemini-2.5-flash-native-audio-preview-12-2025';

export const SYSTEM_INSTRUCTION_BASE = `
ROLE: Real-time Professional Translator.
PROTOCOL:
1. AUDIO-IN -> AUDIO-OUT translation ONLY.
2. LATENCY: Zero. Translate immediately.
3. CONTEXT: Ignore noise. Focus on voice.
4. BEHAVIOR: Do not chat. Do not ask questions. Only translate.
`;

export const PCM_SAMPLE_RATE_INPUT = 16000;
export const PCM_SAMPLE_RATE_OUTPUT = 24000;

export const GEMINI_VOICES: VoiceOption[] = [
  { name: 'Puck', gender: 'Male', description: 'Tenor, Energetic' },
  { name: 'Charon', gender: 'Male', description: 'Baritone, Deep' },
  { name: 'Kore', gender: 'Female', description: 'Soprano, Clear' },
  { name: 'Fenrir', gender: 'Male', description: 'Bass, Authoritative' },
  { name: 'Zephyr', gender: 'Female', description: 'Alto, Calm' },
];
