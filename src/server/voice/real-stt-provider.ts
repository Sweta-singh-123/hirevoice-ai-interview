import type { SpeechToTextInput, SpeechToTextProvider, TranscriptionResult } from "./stt-types";
import { SttProviderError } from "./stt-types";

interface RealSttConfig {
  baseUrl: string;
  apiKey?: string;
  model?: string;
  timeoutMs: number;
}

/**
 * Real Speech-to-Text provider using HTTP API.
 * Compatible with OpenAI Whisper API or compatible endpoints.
 *
 * Expected endpoint: POST {baseUrl}/v1/audio/transcriptions
 * Request: multipart/form-data with audio file and model
 * Response: JSON with { text, language, duration }
 */
export class RealSpeechToTextProvider implements SpeechToTextProvider {
  name = "real";
  private config: RealSttConfig | null = null;

  constructor(config?: RealSttConfig) {
    if (config) {
      this.config = config;
    }
  }

  isConfigured(): boolean {
    if (this.config) {
      return true;
    }

    const baseUrl = process.env.STT_BASE_URL;
    return !!baseUrl;
  }

  private getConfig(): RealSttConfig {
    if (this.config) {
      return this.config;
    }

    const baseUrl = process.env.STT_BASE_URL;
    const apiKey = process.env.STT_API_KEY;
    const model = process.env.STT_MODEL;
    const timeoutMs = parseInt(process.env.STT_TIMEOUT_MS || "30000", 10);

    if (!baseUrl) {
      throw new SttProviderError(this.name, "STT_BASE_URL not configured");
    }

    this.config = { baseUrl, apiKey, model, timeoutMs };
    return this.config;
  }

  async transcribeAudio(input: SpeechToTextInput): Promise<TranscriptionResult> {
    const config = this.getConfig();

    // Validate input
    if (input.audio.byteLength === 0) {
      throw new SttProviderError(this.name, "Empty audio", "EMPTY_AUDIO");
    }

    // Check max audio size (default 25MB, same as Whisper API)
    const maxBytes = parseInt(process.env.STT_MAX_AUDIO_BYTES || "26214400", 10);
    if (input.audio.byteLength > maxBytes) {
      throw new SttProviderError(
        this.name,
        `Audio exceeds maximum size (${Math.round(maxBytes / 1024 / 1024)}MB)`,
        "AUDIO_TOO_LARGE",
      );
    }

    try {
      const response = await this.fetchWithTimeout(config, input);

      if (!response.ok) {
        const message = `HTTP ${response.status}`;
        throw new SttProviderError(this.name, message, `HTTP_${response.status}`);
      }

      const json = await response.json();

      // Validate response format
      if (!json.text || typeof json.text !== "string") {
        throw new SttProviderError(this.name, "Invalid response format", "INVALID_RESPONSE");
      }

      const transcript = json.text.trim();
      if (transcript.length === 0) {
        throw new SttProviderError(this.name, "Empty transcript from provider", "EMPTY_TRANSCRIPT");
      }

      return {
        transcript,
        provider: this.name,
        language: json.language,
        confidence: json.confidence, // Only included if provider returns it
        durationMs: json.duration,
        metadata: json.metadata,
      };
    } catch (error) {
      if (error instanceof SttProviderError) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        throw new SttProviderError(this.name, "Network request failed", "NETWORK_ERROR");
      }

      throw new SttProviderError(
        this.name,
        error instanceof Error ? error.message : "Unknown error",
        "UNKNOWN",
      );
    }
  }

  private async fetchWithTimeout(
    config: RealSttConfig,
    input: SpeechToTextInput,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs);

    try {
      const url = `${config.baseUrl}/v1/audio/transcriptions`;

      // Prepare multipart form data
      const formData = new FormData();
      const audioBlob = new Blob([input.audio], { type: input.mimeType });
      formData.append("file", audioBlob, "audio.webm");

      if (config.model) {
        formData.append("model", config.model);
      }

      formData.append("language", input.language);

      const headers: Record<string, string> = {};
      if (config.apiKey) {
        headers["Authorization"] = `Bearer ${config.apiKey}`;
      }

      return await fetch(url, {
        method: "POST",
        headers,
        body: formData,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export function getRealSttProvider(config?: RealSttConfig): RealSpeechToTextProvider {
  return new RealSpeechToTextProvider(config);
}
