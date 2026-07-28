import "server-only";
import { getLiveKitConfig } from "./config";
import { LiveKitProvider } from "./provider";
import type { VideoProvider } from "./types";

let instance: VideoProvider | null = null;

export function getVideoProvider(): VideoProvider | null {
  if (!instance) {
    const config = getLiveKitConfig();
    if (config) {
      instance = new LiveKitProvider(config);
    }
  }
  return instance;
}

export function getOrThrow(): VideoProvider {
  const provider = getVideoProvider();
  if (!provider) {
    throw new Error(
      "Video provider is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET to enable live video interviews.",
    );
  }
  return provider;
}
