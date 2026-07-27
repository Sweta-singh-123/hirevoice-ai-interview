import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { KokoroTextToSpeechProvider } from "@/server/voice/kokoro-provider";
import type { TextToSpeechInput } from "@/server/voice/types";

describe("Kokoro TTS Provider", () => {
  let provider: KokoroTextToSpeechProvider;

  beforeEach(() => {
    // Reset environment variables
    delete process.env.KOKORO_SERVICE_URL;
    delete process.env.KOKORO_SERVICE_TOKEN;
    delete process.env.KOKORO_VOICE;
    delete process.env.KOKORO_TIMEOUT_MS;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("Configuration", () => {
    it("is not configured when KOKORO_SERVICE_URL is missing", () => {
      provider = new KokoroTextToSpeechProvider();
      expect(provider.isConfigured()).toBe(false);
    });

    it("is configured when KOKORO_SERVICE_URL is set", () => {
      process.env.KOKORO_SERVICE_URL = "http://localhost:8000";
      process.env.KOKORO_VOICE = "af_heart";
      provider = new KokoroTextToSpeechProvider();
      expect(provider.isConfigured()).toBe(true);
    });

    it("uses provided config over environment variables", () => {
      provider = new KokoroTextToSpeechProvider({
        serviceUrl: "http://custom-kokoro:8000",
        voice: "af_heart",
        timeoutMs: 5000,
      });
      expect(provider.isConfigured()).toBe(true);
    });
  });

  describe("Text validation", () => {
    beforeEach(() => {
      process.env.KOKORO_SERVICE_URL = "http://localhost:8000";
      process.env.KOKORO_VOICE = "af_heart";
      provider = new KokoroTextToSpeechProvider();
    });

    it("rejects empty text", async () => {
      const input: TextToSpeechInput = {
        text: "   ",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow("Text cannot be empty");
    });

    it("rejects text exceeding 5000 characters", async () => {
      const input: TextToSpeechInput = {
        text: "a".repeat(5001),
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow("Text length exceeds maximum");
    });

    it("accepts text up to 5000 characters", async () => {
      const text = "a".repeat(5000);
      const input: TextToSpeechInput = {
        text,
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      // Mock fetch to avoid actual network call
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Map([["content-type", "audio/wav"]]),
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(100)),
      });

      const result = await provider.synthesizeSpeech(input);
      expect(result).toBeDefined();
      expect(result.audio.byteLength).toBe(100);
    });
  });

  describe("Provider errors", () => {
    beforeEach(() => {
      process.env.KOKORO_SERVICE_URL = "http://localhost:8000";
      process.env.KOKORO_VOICE = "af_heart";
      provider = new KokoroTextToSpeechProvider();
    });

    it("throws on HTTP error responses", async () => {
      const input: TextToSpeechInput = {
        text: "Hello world",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow("HTTP 500");
    });

    it("throws on invalid content type", async () => {
      const input: TextToSpeechInput = {
        text: "Hello world",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Map([["content-type", "text/plain"]]),
      });

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow("Invalid content type");
    });

    it("throws on empty audio response", async () => {
      const input: TextToSpeechInput = {
        text: "Hello world",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Map([["content-type", "audio/wav"]]),
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
      });

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow("Empty audio response");
    });

    it("throws on network errors", async () => {
      const input: TextToSpeechInput = {
        text: "Hello world",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      global.fetch = vi.fn().mockRejectedValueOnce(new TypeError("fetch failed"));

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow("Network request failed");
    });

    it("throws on timeout", async () => {
      const input: TextToSpeechInput = {
        text: "Hello world",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      provider = new KokoroTextToSpeechProvider({
        serviceUrl: "http://localhost:8000",
        voice: "af_heart",
        timeoutMs: 100,
      });

      global.fetch = vi.fn().mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            setTimeout(
              () => reject(new Error("The operation was aborted.")),
              200,
            );
          }),
      );

      await expect(provider.synthesizeSpeech(input)).rejects.toThrow();
    });
  });

  describe("Successful synthesis", () => {
    beforeEach(() => {
      process.env.KOKORO_SERVICE_URL = "http://localhost:8000";
      process.env.KOKORO_VOICE = "af_heart";
      provider = new KokoroTextToSpeechProvider();
    });

    it("returns audio with correct mime type", async () => {
      const input: TextToSpeechInput = {
        text: "Welcome to your interview",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      const mockAudio = new ArrayBuffer(1000);
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Map([["content-type", "audio/wav"]]),
        arrayBuffer: () => Promise.resolve(mockAudio),
      });

      const result = await provider.synthesizeSpeech(input);

      expect(result).toEqual({
        audio: mockAudio,
        mimeType: "audio/wav",
        provider: "kokoro",
      });
    });

    it("sends correct request to Kokoro service", async () => {
      const input: TextToSpeechInput = {
        text: "Test message",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      const mockAudio = new ArrayBuffer(100);
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Map([["content-type", "audio/wav"]]),
        arrayBuffer: () => Promise.resolve(mockAudio),
      });

      await provider.synthesizeSpeech(input);

      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:8000/api/tts",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({
            text: "Test message",
            voice: "af_heart",
            format: "wav",
          }),
        }),
      );
    });

    it("includes authorization header when token is provided", async () => {
      provider = new KokoroTextToSpeechProvider({
        serviceUrl: "http://localhost:8000",
        voice: "af_heart",
        serviceToken: "secret-token",
        timeoutMs: 10000,
      });

      const input: TextToSpeechInput = {
        text: "Test",
        language: "en",
        speaker: "af_heart",
        model: "default",
      };

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Map([["content-type", "audio/wav"]]),
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(100)),
      });

      await provider.synthesizeSpeech(input);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer secret-token",
          }),
        }),
      );
    });
  });
});
