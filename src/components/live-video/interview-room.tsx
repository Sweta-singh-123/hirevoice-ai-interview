"use client";

import { useCallback, useState } from "react";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import type { RoomOptions } from "livekit-client";

interface InterviewRoomProps {
  token: string;
  serverUrl: string;
  roomName: string;
  userName: string;
  role: "recruiter" | "candidate";
  onDisconnect: () => void;
  startedAt: Date;
}

export function InterviewRoom({
  token,
  serverUrl,
  roomName,
  userName,
  role,
  onDisconnect,
  startedAt,
}: InterviewRoomProps) {
  const [isMicEnabled, setIsMicEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [elapsedTime, setElapsedTime] = useState(0);

  // Update elapsed time
  useCallback(() => {
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startedAt.getTime()) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [startedAt]);

  const roomOptions: Partial<RoomOptions> = {
    audioCaptureDefaults: isMicEnabled
      ? {
          noiseSuppression: true,
        }
      : { noiseSuppression: false },
    videoCaptureDefaults: isVideoEnabled
      ? {
          resolution: {
            width: 1280,
            height: 720,
            frameRate: 30,
          },
        }
      : undefined,
  };

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${minutes}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="flex flex-col h-screen bg-black">
      {/* Header with Timer */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">⏱️</span>
          <span className="text-white font-mono">{formatTime(elapsedTime)}</span>
        </div>

        <h1 className="text-white font-semibold flex-1 text-center">Live Interview</h1>

        <div className="text-slate-400 text-sm">{userName}</div>
      </div>

      {/* Video Room */}
      {serverUrl && token && (
        <LiveKitRoom
          token={token}
          serverUrl={serverUrl}
          onDisconnected={onDisconnect}
          options={roomOptions}
          className="flex-1"
        >
          <VideoConference />
        </LiveKitRoom>
      )}

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 px-6 py-6 border-t border-slate-700 bg-slate-900">
        {/* Microphone Toggle */}
        <button
          onClick={() => setIsMicEnabled(!isMicEnabled)}
          className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
            isMicEnabled
              ? "bg-slate-700 text-white hover:bg-slate-600"
              : "bg-red-900 text-red-200 hover:bg-red-800"
          }`}
          title={isMicEnabled ? "Mute microphone" : "Unmute microphone"}
        >
          {isMicEnabled ? "🎤 Mute" : "🔇 Unmute"}
        </button>

        {/* Camera Toggle */}
        <button
          onClick={() => setIsVideoEnabled(!isVideoEnabled)}
          className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
            isVideoEnabled
              ? "bg-slate-700 text-white hover:bg-slate-600"
              : "bg-red-900 text-red-200 hover:bg-red-800"
          }`}
          title={isVideoEnabled ? "Turn off camera" : "Turn on camera"}
        >
          {isVideoEnabled ? "📹 Camera On" : "📹 Camera Off"}
        </button>

        {/* Leave Button */}
        <button
          onClick={onDisconnect}
          className="px-4 py-2 rounded-lg font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors"
          title="Leave interview"
        >
          🚪 Leave
        </button>
      </div>
    </div>
  );
}
