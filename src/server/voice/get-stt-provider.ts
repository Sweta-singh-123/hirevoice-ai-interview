import { isDatabaseConfigured, isProduction } from "@/server/env";
import { mockSttProvider } from "./mock-stt-provider";
import { getRealSttProvider } from "./real-stt-provider";
import type { SpeechToTextProvider } from "./stt-types";

let cachedProvider: SpeechToTextProvider | null = null;
let usingFallback = false;

/**
 * Get the configured Speech-to-Text provider.
 *
 * Selection logic:
 * 1. If STT_PROVIDER=real and endpoint is configured, use real provider
 * 2. If STT_PROVIDER=mock, use mock provider
 * 3. If running in database-configured development, try real first, fall back to mock
 * 4. If production, require explicit STT_PROVIDER configuration
 * 5. If mock-only mode (no database), use mock provider
 *
 * Fallback behavior in production logs a warning.
 */
export function getSpeechToTextProvider(): SpeechToTextProvider {
  if (cachedProvider) {
    return cachedProvider;
  }

  const providerName = process.env.STT_PROVIDER?.toLowerCase();
  const realProvider = getRealSttProvider();
  const isRealConfigured = realProvider.isConfigured();
  const isDev = isDatabaseConfigured();
  const isProd = isProduction();

  // Explicit mock selection
  if (providerName === "mock") {
    cachedProvider = mockSttProvider;
    return cachedProvider;
  }

  // Explicit real selection
  if (providerName === "real") {
    if (isRealConfigured) {
      cachedProvider = realProvider;
      return cachedProvider;
    }

    // Real requested but not configured
    if (isProd) {
      throw new Error(
        "STT_PROVIDER=real but STT is not configured. Set STT_BASE_URL and optionally STT_API_KEY.",
      );
    }

    // In development, fall back to mock
    console.warn("[STT] STT_PROVIDER=real but STT is not configured. Using mock provider for development.");
    usingFallback = true;
    cachedProvider = mockSttProvider;
    return cachedProvider;
  }

  // No explicit selection
  if (!providerName) {
    // In development with database, try real first
    if (isDev && isRealConfigured) {
      cachedProvider = realProvider;
      console.info("[STT] Using real STT provider (configured)");
      return cachedProvider;
    }

    // Development without real STT, use mock
    if (isDev) {
      cachedProvider = mockSttProvider;
      console.info("[STT] Using mock STT provider (development fallback)");
      return cachedProvider;
    }

    // Mock-only mode (no database, not production)
    if (!isProd) {
      cachedProvider = mockSttProvider;
      return cachedProvider;
    }

    // Production without explicit provider
    throw new Error(
      'STT_PROVIDER not set. Set to "real" (with STT_BASE_URL) or "mock".',
    );
  }

  // Unknown provider name
  throw new Error(`Unknown STT_PROVIDER: ${providerName}. Set to "real" or "mock".`);
}

export function isUsingSttFallback(): boolean {
  return usingFallback;
}

/**
 * Get provider status for diagnostics.
 */
export function getSttProviderStatus(): {
  provider: string;
  configured: boolean;
  usingFallback: boolean;
} {
  const provider = getSpeechToTextProvider();
  return {
    provider: provider.name,
    configured: provider.isConfigured(),
    usingFallback,
  };
}
