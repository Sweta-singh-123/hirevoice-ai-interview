"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WaitingRoom } from "./waiting-room";
import { InterviewRoom } from "./interview-room";
import { LIVEKIT_URL, isLiveKitConfigured } from "@/lib/livekit-client";

interface LiveVideoPageProps {
  interviewId: string;
  candidateName: string;
  recruiterName: string;
  jobTitle: string;
  scheduledTime: string;
  role: "recruiter" | "candidate";
}

type PageState = "waiting-room" | "joining" | "live-interview" | "error";

interface JoinTokenResponse {
  token: string;
  roomName: string;
  serverUrl: string;
}

export function LiveVideoPage({
  interviewId,
  candidateName,
  recruiterName,
  jobTitle,
  scheduledTime,
  role,
}: LiveVideoPageProps) {
  const router = useRouter();
  const [state, setState] = useState<PageState>("waiting-room");
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<Date>(new Date());

  // Check if LiveKit is configured
  useEffect(() => {
    if (!isLiveKitConfigured()) {
      setError("Live video is not available. Please contact support.");
      setState("error");
    }
  }, []);

  const handleJoin = useCallback(async () => {
    try {
      setState("joining");
      setError(null);

      const response = await fetch("/api/live-video/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId, role }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to join interview");
      }

      const data: JoinTokenResponse = await response.json();
      setToken(data.token);
      setRoomName(data.roomName);
      setStartedAt(new Date());
      setState("live-interview");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to join interview";
      setError(errorMessage);
      setState("waiting-room");
    }
  }, [interviewId, role]);

  const handleDisconnect = useCallback(() => {
    setState("waiting-room");
    setToken(null);
    setRoomName(null);

    // Redirect based on role
    if (role === "candidate") {
      router.push("/candidate/interviews");
    } else {
      router.push("/staff/dashboard");
    }
  }, [role, router]);

  const interviewTitle = `${jobTitle} - Live Interview`;

  if (state === "error") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
        <div className="max-w-md text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Something went wrong</h1>
          <p className="text-slate-400 mb-6">{error}</p>
          <button
            onClick={() => router.back()}
            className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (state === "live-interview" && token && roomName) {
    return (
      <InterviewRoom
        token={token}
        serverUrl={LIVEKIT_URL || ""}
        roomName={roomName}
        userName={role === "recruiter" ? recruiterName : candidateName}
        role={role}
        onDisconnect={handleDisconnect}
        startedAt={startedAt}
      />
    );
  }

  return (
    <WaitingRoom
      interviewTitle={interviewTitle}
      recruiterName={recruiterName}
      scheduledTime={scheduledTime}
      onJoin={handleJoin}
      isLoading={state === "joining"}
    />
  );
}
