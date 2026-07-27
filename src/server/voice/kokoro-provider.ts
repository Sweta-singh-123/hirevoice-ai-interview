import type { AudioResponse, TextToSpeechInput, TextToSpeechProvider } from "./types";
import { TtsProviderError } from "./types";

interface KokoroConfig {
  serviceUrl: string;
  serviceToken?: string;
  voice: string;
  timeoutMs: number;
}

/**
 * Kokoro TTS provider.
 * Integrates with a Kokoro TTS service (local or remote).
 *
 * Expected endpoint: POST {serviceUrl}/api/tts
 * Request body: { text, voice, format }
 * Response: audio/wav or audio/mpeg binary
 *
 * Voice options: af_heart (American female), af_bella, af_sarah, am_adam, etc.
 */
export class KokoroTextToSpeechProvider implements TextToSpeechProvider {
  name = "kokoro";
  private config: KokoroConfig | null = null;

  constructor(config?: KokoroConfig) {
    if (config) {
      this.config = config;
    }
  }

  isConfigured(): boolean {
    if (this.config) {
      return true;
    }

    const serviceUrl = process.env.KOKORO_SERVICE_URL;
    const voice = process.env.KOKORO_VOICE;

    return !!(serviceUrl && voice);
  }

  private getConfig(): KokoroConfig {
    if (this.config) {
      return this.config;
    }

    const serviceUrl = process.env.KOKORO_SERVICE_URL;
    const serviceToken = process.env.KOKORO_SERVICE_TOKEN;
    const voice = process.env.KOKORO_VOICE || "af_heart";
    const timeoutMs = parseInt(process.env.KOKORO_TIMEOUT_MS || "10000", 10);

    if (!serviceUrl) {
      throw new TtsProviderError(this.name, "KOKORO_SERVICE_URL not configured");
    }

    this.config = { serviceUrl, serviceToken, voice, timeoutMs };
    return this.config;
  }

  async synthesizeSpeech(input: TextToSpeechInput): Promise<AudioResponse> {
    const config = this.getConfig();

    // Validate input text length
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
    config: KokoroConfig,
    input: TextToSpeechInput,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs);

    try {
      const url = `${config.serviceUrl}/api/tts`;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (config.serviceToken) {
        headers["Authorization"] = `Bearer ${config.serviceToken}`;
      }

      const body = JSON.stringify({
        text: input.text,
        voice: config.voice,
        format: "wav",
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

export function getKokoroProvider(config?: KokoroConfig): KokoroTextToSpeechProvider {
  return new KokoroTextToSpeechProvider(config);
}
