import { isDatabaseConfigured, isProduction } from "@/server/env";
import { mockTtsProvider } from "./mock-provider";
import { getCoquiProvider } from "./coqui-provider";
import { getKokoroProvider } from "./kokoro-provider";
import type { TextToSpeechProvider } from "./types";

let cachedProvider: TextToSpeechProvider | null = null;
let usingFallback = false;

/**
 * Get the configured TTS provider.
 *
 * Selection logic:
 * 1. If TTS_PROVIDER=kokoro and Kokoro is configured, use Kokoro provider
 * 2. If TTS_PROVIDER=coqui and Coqui is configured, use Coqui provider
 * 3. If TTS_PROVIDER=mock, use mock provider
 * 4. If running in database-configured development, try Kokoro first, then Coqui, fall back to mock
 * 5. If production, require explicit TTS_PROVIDER configuration
 * 6. If mock-only mode (no database), use mock provider
 *
 * Fallback behavior in production logs a warning and may fail future synthesis.
 */
export function getTextToSpeechProvider(): TextToSpeechProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const providerName = process.env.TTS_PROVIDER?.toLowerCase();
  const kokoroProvider = getKokoroProvider();
  const coquiProvider = getCoquiProvider();
  const isKokoroConfigured = kokoroProvider.isConfigured();
  const isCoquiConfigured = coquiProvider.isConfigured();
  const isDev = isDatabaseConfigured();
  const isProd = isProduction();

  // Explicit mock selection
  if (providerName === "mock") {
    cachedProvider = mockTtsProvider;
    return cachedProvider;
  }

  // Explicit Kokoro selection
  if (providerName === "kokoro") {
    if (isKokoroConfigured) {
      cachedProvider = kokoroProvider;
      return cachedProvider;
    }

    // Kokoro requested but not configured
    if (isProd) {
      throw new Error(
        "TTS_PROVIDER=kokoro but Kokoro is not configured. Set KOKORO_SERVICE_URL and KOKORO_VOICE.",
      );
    }

    // In development, fall back to mock
    console.warn(
      "[TTS] TTS_PROVIDER=kokoro but Kokoro is not configured. Using mock provider for development.",
    );
    usingFallback = true;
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
    // In development with database, try Kokoro first, then Coqui
    if (isDev && isKokoroConfigured) {
      cachedProvider = kokoroProvider;
      console.info("[TTS] Using Kokoro TTS provider (configured)");
      return cachedProvider;
    }

    if (isDev && isCoquiConfigured) {
      cachedProvider = coquiProvider;
      console.info("[TTS] Using Coqui TTS provider (configured)");
      return cachedProvider;
    }

    // Development without real TTS, use mock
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
      'TTS_PROVIDER not set. Set to "kokoro" (with KOKORO_SERVICE_URL), ' +
        '"coqui" (with COQUI_TTS_* env vars), or "mock".',
    );
  }

  // Unknown provider name
  throw new Error(`Unknown TTS_PROVIDER: ${providerName}. Set to "kokoro", "coqui", or "mock".`);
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
