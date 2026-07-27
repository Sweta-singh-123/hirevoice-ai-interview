export interface SpeechToTextInput {
  audio: ArrayBuffer;
  mimeType: string;
  language: string;
}

export interface TranscriptionResult {
  transcript: string;
  provider: string;
  language?: string;
  confidence?: number;
  durationMs?: number;
  metadata?: Record<string, unknown>;
}

export interface SpeechToTextProvider {
  name: string;
  isConfigured(): boolean;
  transcribeAudio(input: SpeechToTextInput): Promise<TranscriptionResult>;
}

export class SttProviderError extends Error {
  constructor(
    public provider: string,
    message: string,
    public code?: string,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "SttProviderError";
  }
}

/**
 * MIME types supported for recording and transcription.
 * Browser will select the first supported type.
 */
export const SUPPORTED_AUDIO_MIMES = [
  "audio/webm;codecs=opus",
  "audio/webm;codecs=vp8",
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg;codecs=opus",
  "audio/ogg",
];
