export interface TextToSpeechInput {
  text: string;
  language: string;
  speaker: string;
  model: string;
  speakingRate?: number;
  pitch?: number;
}

export interface AudioResponse {
  audio: ArrayBuffer;
  mimeType: string;
  provider: string;
  durationMs?: number;
}

export interface TextToSpeechProvider {
  name: string;
  isConfigured(): boolean;
  synthesizeSpeech(input: TextToSpeechInput): Promise<AudioResponse>;
}

export class TtsProviderError extends Error {
  constructor(
    public provider: string,
    message: string,
    public code?: string,
  ) {
    super(`[${provider}] ${message}`);
    this.name = "TtsProviderError";
  }
}
