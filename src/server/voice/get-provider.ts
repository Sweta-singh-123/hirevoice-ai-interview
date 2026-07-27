import { isDatabaseConfigured, isProduction } from "@/server/env";
import { mockTtsProvider } from "./mock-provider";
import { getCoquiProvider } from "./coqui-provider";
import type { TextToSpeechProvider } from "./types";

let cachedProvider: TextToSpeechProvider | null = null;
let usingFallback = false;

/**
 * Get the configured TTS provider.
 *
 * Selection logic:
 * 1. If TTS_PROVIDER=coqui and Coqui is configured, use real Coqui provider
 * 2. If TTS_PROVIDER=mock, use mock provider
 * 3. If running in database-configured development, try Coqui first, fall back to mock
 * 4. If production, require explicit TTS_PROVIDER configuration
 * 5. If mock-only mode (no database), use mock provider
 *
 * Fallback behavior in production logs a warning and may fail future synthesis.
 */
export function getTextToSpeechProvider(): TextToSpeechProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const providerName = process.env.TTS_PROVIDER?.toLowerCase();
  const coquiProvider = getCoquiProvider();
  const isCoquiConfigured = coquiProvider.isConfigured();
  const isDev = isDatabaseConfigured();
  const isProd = isProduction();

  // Explicit mock selection
  if (providerName === "mock") {
    cachedProvider = mockTtsProvider;
    return cachedProvider;
  }

  // Explicit Coqui selection
  if (providerName === "coqui") {
    if (isCoquiConfigured) {
      cachedProvider = coquiProvider;
      return cachedProvider;
    }

    // Coqui requested but not configured
    if (isProd) {
      throw new Error(
        "TTS_PROVIDER=coqui but Coqui is not configured. Set COQUI_TTS_BASE_URL, " +
          "COQUI_TTS_MODEL, COQUI_TTS_SPEAKER, COQUI_TTS_LANGUAGE.",
      );
    }

    // In development, fall back to mock
    console.warn(
      "[TTS] TTS_PROVIDER=coqui but Coqui is not configured. Using mock provider for development.",
    );
    usingFallback = true;
    cachedProvider = mockTtsProvider;
    return cachedProvider;
  }

  // No explicit selection
  if (!providerName) {
    // In development with database, try Coqui first
    if (isDev && isCoquiConfigured) {
      cachedProvider = coquiProvider;
      console.info("[TTS] Using Coqui TTS provider (configured)");
      return cachedProvider;
    }

    // Development without Coqui, use mock
    if (isDev) {
      cachedProvider = mockTtsProvider;
      console.info("[TTS] Using mock TTS provider (development fallback)");
      return cachedProvider;
    }

    // Mock-only mode (no database, not production)
    if (!isProd) {
      cachedProvider = mockTtsProvider;
      return cachedProvider;
    }

    // Production without explicit provider
    throw new Error(
      'TTS_PROVIDER not set. Set to "coqui" (with COQUI_TTS_* env vars) or "mock".',
    );
  }

  // Unknown provider name
  throw new Error(`Unknown TTS_PROVIDER: ${providerName}. Set to "coqui" or "mock".`);
}

export function isUsingTtsFallback(): boolean {
  return usingFallback;
}

/**
 * Get provider status for diagnostics.
 * Does not perform actual synthesis — only checks configuration.
 */
export function getTtsProviderStatus(): {
  provider: string;
  configured: boolean;
  usingFallback: boolean;
} {
  const provider = getTextToSpeechProvider();
  return {
    provider: provider.name,
    configured: provider.isConfigured(),
    usingFallback,
  };
}
