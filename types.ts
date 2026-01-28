
export interface Language {
  code: string;
  name: string;
  flag: string;
}

export enum TranslationMode {
  QUICK = 'QUICK',         // One direction: Source -> Target
  CONVERSATION = 'CONVERSATION' // Bidirectional: Detects Lang A or B -> Translates to other
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model'; // 'user' is the original speech, 'model' is the translation
  text: string;
  language?: string; // The detected or target language
  isFinal: boolean;
  timestamp: number;
  feedback?: 'like' | 'dislike';
}

export interface AudioConfig {
  sampleRate: number;
}

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type PackStatus = 'idle' | 'downloading' | 'downloaded' | 'update_available';

export interface LanguagePack {
  code: string;
  version: number;
  size: string; // e.g. "45 MB"
}

export interface VoiceOption {
  name: string;
  gender: 'Male' | 'Female';
  description: string;
}
