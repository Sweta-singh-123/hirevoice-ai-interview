import "server-only";
import type { LiveKitConfig } from "./types";

export function getLiveKitConfig(): LiveKitConfig | null {
  const url = process.env.LIVEKIT_URL?.trim();
  const apiKey = process.env.LIVEKIT_API_KEY?.trim();
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();

  if (!url || !apiKey || !apiSecret) {
    return null;
  }

  return { url, apiKey, apiSecret };
}

export function isLiveVideoEnabled(): boolean {
  return getLiveKitConfig() !== null;
}

export function assertLiveKitConfigured(): LiveKitConfig {
  const config = getLiveKitConfig();
  if (!config) {
    throw new Error(
      "LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET to enable live video interviews.",
    );
  }
  return config;
}
