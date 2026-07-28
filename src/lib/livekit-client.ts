import { LiveKitRoom, VideoConference, ParticipantTile, GridLayout } from "@livekit/components-react";
import type { RoomOptions } from "livekit-client";

export const LIVEKIT_URL = process.env.NEXT_PUBLIC_LIVEKIT_URL;

export interface JoinRoomConfig {
  token: string;
  roomName: string;
  userName: string;
  onDisconnect?: () => void;
}

// Client-side room configuration
export function getVideoRoomOptions(): Partial<RoomOptions> {
  return {
    audioCaptureDefaults: {
      noiseSuppression: true,
    },
    videoCaptureDefaults: {
      resolution: {
        width: 640,
        height: 480,
        frameRate: 30,
      },
    },
  };
}

export function isLiveKitConfigured(): boolean {
  return Boolean(LIVEKIT_URL);
}
