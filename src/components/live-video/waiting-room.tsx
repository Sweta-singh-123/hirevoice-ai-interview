"use client";

import { useCallback, useEffect, useState } from "react";

interface WaitingRoomProps {
  interviewTitle: string;
  recruiterName: string;
  scheduledTime: string;
  onJoin: () => void;
  isLoading?: boolean;
}

interface DeviceStatus {
  camera: "checking" | "ready" | "error" | "denied";
  microphone: "checking" | "ready" | "error" | "denied";
  speaker: "checking" | "ready" | "error";
}

export function WaitingRoom({
  interviewTitle,
  recruiterName,
  scheduledTime,
  onJoin,
  isLoading = false,
}: WaitingRoomProps) {
  const [devices, setDevices] = useState<DeviceStatus>({
    camera: "checking",
    microphone: "checking",
    speaker: "checking",
  });
  const [selectedCamera, setSelectedCamera] = useState<string>("");
  const [selectedMicrophone, setSelectedMicrophone] = useState<string>("");
  const [videoPreview, setVideoPreview] = useState<MediaStream | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  // Check device permissions on mount
  useEffect(() => {
    const checkDevices = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: true,
        });

        // Set preview stream
        setVideoPreview(stream);

        // Update device status
        setDevices({
          camera: "ready",
          microphone: "ready",
          speaker: "ready",
        });

        // Cleanup on unmount
        return () => {
          stream.getTracks().forEach((track) => track.stop());
        };
      } catch (error) {
        console.error("Device check failed:", error);
        const err = error as Error;

        if (err.name === "NotAllowedError") {
          setDevices({
            camera: "denied",
            microphone: "denied",
            speaker: "error",
          });
        } else if (err.name === "NotFoundError") {
          setDevices({
            camera: "error",
            microphone: "error",
            speaker: "error",
          });
        } else {
          setDevices({
            camera: "error",
            microphone: "error",
            speaker: "error",
          });
        }
      }
    };

    checkDevices();
  }, []);

  const canJoin =
    devices.camera === "ready" &&
    devices.microphone === "ready" &&
    selectedCamera &&
    selectedMicrophone &&
    !isLoading;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Interview Info */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-white mb-2">{interviewTitle}</h1>
          <p className="text-slate-300 mb-1">with {recruiterName}</p>
          <p className="text-slate-400 text-sm">{scheduledTime}</p>
        </div>

        {/* Main Content */}
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-2xl">
          {/* Video Preview */}
          <div className="aspect-video bg-black flex items-center justify-center relative">
            {videoPreview && devices.camera === "ready" ? (
              <video
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                ref={(video) => {
                  if (video && !video.srcObject) {
                    video.srcObject = videoPreview;
                  }
                }}
              />
            ) : (
              <div className="text-center">
                {devices.camera === "checking" && (
                  <>
                    <div className="w-12 h-12 border-4 border-slate-400 border-t-blue-500 rounded-full animate-spin mx-auto mb-2" />
                    <p className="text-slate-400">Checking camera...</p>
                  </>
                )}
                {devices.camera === "denied" && (
                  <>
                    <div className="text-4xl mx-auto mb-2">⚠️</div>
                    <p className="text-slate-400">Camera access denied</p>
                  </>
                )}
                {devices.camera === "error" && (
                  <>
                    <div className="text-4xl mx-auto mb-2">📹</div>
                    <p className="text-slate-400">Camera not available</p>
                  </>
                )}
                {devices.camera === "ready" && (
                  <>
                    <div className="text-4xl mx-auto mb-2">✓</div>
                    <p className="text-slate-400">Camera ready</p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Device Controls */}
          <div className="p-6 border-t border-slate-700">
            {/* Camera Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-white mb-2 flex items-center">
                <span className="mr-2">📹</span>
                Camera
              </label>
              <select
                value={selectedCamera}
                onChange={(e) => setSelectedCamera(e.target.value)}
                disabled={devices.camera !== "ready"}
                className="w-full px-4 py-2 rounded-lg bg-slate-700 text-white border border-slate-600 hover:border-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              >
                <option value="">Select camera...</option>
                <option value="default">Default Camera</option>
              </select>
            </div>

            {/* Microphone Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-white mb-2 flex items-center">
                <span className="mr-2">🎤</span>
                Microphone
              </label>
              <select
                value={selectedMicrophone}
                onChange={(e) => setSelectedMicrophone(e.target.value)}
                disabled={devices.microphone !== "ready"}
                className="w-full px-4 py-2 rounded-lg bg-slate-700 text-white border border-slate-600 hover:border-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              >
                <option value="">Select microphone...</option>
                <option value="default">Default Microphone</option>
              </select>
            </div>

            {/* Speaker Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-white mb-2 flex items-center">
                <span className="mr-2">🔊</span>
                Speaker
              </label>
              <select
                disabled={devices.speaker !== "ready"}
                className="w-full px-4 py-2 rounded-lg bg-slate-700 text-white border border-slate-600 hover:border-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-50"
              >
                <option value="default">Default Speaker</option>
              </select>
            </div>

            {/* Device Status */}
            <div className="mb-6 grid grid-cols-3 gap-3">
              <DeviceStatusIndicator emoji="📹" label="Camera" status={devices.camera} />
              <DeviceStatusIndicator emoji="🎤" label="Microphone" status={devices.microphone} />
              <DeviceStatusIndicator emoji="🔊" label="Speaker" status={devices.speaker} />
            </div>

            {/* Error Messages */}
            {(devices.camera === "denied" || devices.microphone === "denied") && (
              <div className="mb-6 p-4 rounded-lg bg-red-900/20 border border-red-900/50">
                <p className="text-sm text-red-300 flex items-center">
                  <span className="mr-2">⚠️</span>
                  Please allow camera and microphone access to join the interview.
                </p>
              </div>
            )}

            {/* Join Button */}
            <button
              onClick={onJoin}
              disabled={!canJoin}
              className="w-full py-3 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
            >
              {isLoading && <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {isLoading ? "Joining..." : "Join Interview"}
            </button>
          </div>
        </div>

        {/* Help Text */}
        <p className="text-center text-slate-400 text-sm mt-6">
          Make sure your camera and microphone are working before joining.
        </p>
      </div>
    </div>
  );
}

interface DeviceStatusIndicatorProps {
  emoji: string;
  label: string;
  status: "checking" | "ready" | "error" | "denied";
}

function DeviceStatusIndicator({ emoji, label, status }: DeviceStatusIndicatorProps) {
  const statusConfig = {
    checking: { color: "text-blue-500", text: "Checking" },
    ready: { color: "text-green-500", text: "Ready" },
    error: { color: "text-orange-500", text: "Error" },
    denied: { color: "text-red-500", text: "Denied" },
  };

  const config = statusConfig[status];

  return (
    <div className="p-3 rounded-lg bg-slate-700 border border-slate-600">
      <div className="text-3xl mx-auto mb-1">{emoji}</div>
      <p className="text-xs font-medium text-slate-300 text-center">{label}</p>
      <p className={`text-xs ${config.color} text-center`}>{config.text}</p>
    </div>
  );
}
