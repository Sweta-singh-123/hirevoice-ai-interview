import type { AudioResponse, TextToSpeechInput, TextToSpeechProvider } from "./types";
import { TtsProviderError } from "./types";

interface CoquiConfig {
  baseUrl: string;
  apiKey?: string;
  timeoutMs: number;
}

/**
 * Real Coqui TTS provider using HTTP API.
 * Supports Coqui TTS server or XTTS HTTP wrapper.
 *
 * Expected endpoint: POST {baseUrl}/api/tts
 * Request body: { text, speaker, language, model, speed }
 * Response: audio/wav or audio/mpeg binary
 */
export class CoquiTextToSpeechProvider implements TextToSpeechProvider {
  name = "coqui";
  private config: CoquiConfig | null = null;

  constructor(config?: CoquiConfig) {
    if (config) {
      this.config = config;
    }
  }

  isConfigured(): boolean {
    if (this.config) {
      return true;
    }

    // Try to load from environment
    const baseUrl = process.env.COQUI_TTS_BASE_URL;
    const model = process.env.COQUI_TTS_MODEL;
    const speaker = process.env.COQUI_TTS_SPEAKER;
    const language = process.env.COQUI_TTS_LANGUAGE;

    return !!(baseUrl && model && speaker && language);
  }

  private getConfig(): CoquiConfig {
    if (this.config) {
      return this.config;
    }

    const baseUrl = process.env.COQUI_TTS_BASE_URL;
    const apiKey = process.env.COQUI_TTS_API_KEY;
    const timeoutMs = parseInt(process.env.COQUI_TTS_TIMEOUT_MS || "10000", 10);

    if (!baseUrl) {
      throw new TtsProviderError(this.name, "COQUI_TTS_BASE_URL not configured");
    }

    this.config = { baseUrl, apiKey, timeoutMs };
    return this.config;
  }

  async synthesizeSpeech(input: TextToSpeechInput): Promise<AudioResponse> {
    const config = this.getConfig();

    // Validate input text length to prevent abuse
    if (input.text.length > 5000) {
      throw new TtsProviderError(
        this.name,
        "Text length exceeds maximum (5000 characters)",
        "TEXT_TOO_LONG",
      );
    }

    if (input.text.trim().length === 0) {
      throw new TtsProviderError(this.name, "Text cannot be empty", "EMPTY_TEXT");
    }

    try {
      const response = await this.fetchWithTimeout(config, input);

      if (!response.ok) {
        const message = `HTTP ${response.status}`;
        throw new TtsProviderError(this.name, message, `HTTP_${response.status}`);
      }

      // Validate content type
      const contentType = response.headers.get("content-type")?.toLowerCase() || "";
      if (!contentType.includes("audio/")) {
        throw new TtsProviderError(
          this.name,
          `Invalid content type: ${contentType}`,
          "INVALID_CONTENT_TYPE",
        );
      }

      const buffer = await response.arrayBuffer();

      if (buffer.byteLength === 0) {
        throw new TtsProviderError(this.name, "Empty audio response", "EMPTY_AUDIO");
      }

      return {
        audio: buffer,
        mimeType: contentType.split(";")[0] || "audio/wav",
        provider: this.name,
      };
    } catch (error) {
      if (error instanceof TtsProviderError) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        throw new TtsProviderError(this.name, "Network request failed", "NETWORK_ERROR");
      }

      throw new TtsProviderError(
        this.name,
        error instanceof Error ? error.message : "Unknown error",
        "UNKNOWN",
      );
    }
  }

  private async fetchWithTimeout(
    config: CoquiConfig,
    input: TextToSpeechInput,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs);

    try {
      // Coqui API endpoint
      const url = `${config.baseUrl}/api/tts`;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (config.apiKey) {
        headers["Authorization"] = `Bearer ${config.apiKey}`;
      }

      const body = JSON.stringify({
        text: input.text,
        speaker: input.speaker,
        language: input.language,
        model: input.model,
        speed: input.speakingRate ?? 1.0,
      });

      return await fetch(url, {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export function getCoquiProvider(config?: CoquiConfig): CoquiTextToSpeechProvider {
  return new CoquiTextToSpeechProvider(config);
}
