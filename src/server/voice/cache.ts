import { createHash } from "crypto";

interface CachedAudio {
  buffer: ArrayBuffer;
  mimeType: string;
  timestamp: number;
}

/**
 * Simple in-memory cache for synthesized audio.
 * Bounded by a maximum number of entries to prevent unbounded memory growth.
 *
 * Key format: `provider:model:speaker:language:textHash`
 * This ensures the same question with different voice configs generates separate cache entries.
 *
 * Note: In-memory cache is NOT persistent across server restarts.
 * For production, consider replacing with Redis or filesystem-based cache.
 */
class TtsAudioCache {
  private cache = new Map<string, CachedAudio>();
  private readonly maxEntries = 500;

  get(
    provider: string,
    model: string,
    speaker: string,
    language: string,
    text: string,
  ): ArrayBuffer | null {
    const key = this.getCacheKey(provider, model, speaker, language, text);
    const cached = this.cache.get(key);

    if (cached) {
      return cached.buffer;
    }

    return null;
  }

  set(
    provider: string,
    model: string,
    speaker: string,
    language: string,
    text: string,
    buffer: ArrayBuffer,
    mimeType: string,
  ): void {
    // Simple eviction: if cache is full, clear oldest entries
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = Array.from(this.cache.entries()).sort(
        ([, a], [, b]) => a.timestamp - b.timestamp,
      )[0]?.[0];

      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    const key = this.getCacheKey(provider, model, speaker, language, text);
    this.cache.set(key, {
      buffer,
      mimeType,
      timestamp: Date.now(),
    });
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): { entries: number; maxEntries: number } {
    return {
      entries: this.cache.size,
      maxEntries: this.maxEntries,
    };
  }

  private getCacheKey(
    provider: string,
    model: string,
    speaker: string,
    language: string,
    text: string,
  ): string {
    const textHash = createHash("sha256").update(text).digest("hex").slice(0, 16);
    return `${provider}:${model}:${speaker}:${language}:${textHash}`;
  }
}

export const ttsAudioCache = new TtsAudioCache();
