import "server-only";

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

/**
 * Simple in-memory rate limiter for voice endpoints.
 * Tracks requests per candidate session per minute.
 *
 * In production, this should be replaced with Redis or similar.
 */
class VoiceRateLimiter {
  private limits: Map<string, RateLimitEntry> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  private readonly defaultTtsLimit = 30; // TTS requests per minute
  private readonly defaultSttLimit = 20; // STT requests per minute

  constructor() {
    // Cleanup old entries every 5 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  /**
   * Check if a request should be allowed.
   * Returns { allowed: boolean, retryAfterSeconds: number }
   */
  checkTtsLimit(sessionId: string, limit?: number): { allowed: boolean; retryAfterSeconds: number } {
    return this.check(`tts:${sessionId}`, limit ?? this.defaultTtsLimit);
  }

  checkSttLimit(sessionId: string, limit?: number): { allowed: boolean; retryAfterSeconds: number } {
    return this.check(`stt:${sessionId}`, limit ?? this.defaultSttLimit);
  }

  private check(key: string, limit: number): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    const entry = this.limits.get(key);

    // Reset if window expired
    if (!entry || now > entry.resetTime) {
      this.limits.set(key, {
        count: 1,
        resetTime: now + 60 * 1000, // 1 minute window
      });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    // Check limit
    if (entry.count >= limit) {
      const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
      return { allowed: false, retryAfterSeconds: retryAfter };
    }

    // Increment counter
    entry.count++;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.limits.entries()) {
      if (now > entry.resetTime) {
        this.limits.delete(key);
      }
    }
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.limits.clear();
  }
}

// Singleton instance
const rateLimiter = new VoiceRateLimiter();

export function checkVoiceTtsLimit(sessionId: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  return rateLimiter.checkTtsLimit(sessionId);
}

export function checkVoiceSttLimit(sessionId: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  return rateLimiter.checkSttLimit(sessionId);
}

export function createVoiceRateLimitResponse(retryAfterSeconds: number): Response {
  return new Response("Rate limit exceeded", {
    status: 429,
    headers: {
      "Retry-After": retryAfterSeconds.toString(),
    },
  });
}
