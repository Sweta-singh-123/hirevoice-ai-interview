import "server-only";
import { AccessToken } from "livekit-server-sdk";
import type { VideoProvider, CreateRoomTokenRequest, CreateRoomTokenResponse, CreateRoomRequest, CreateRoomResponse } from "./types";
import type { LiveKitConfig } from "./types";

export class LiveKitProvider implements VideoProvider {
  private config: LiveKitConfig;

  constructor(config: LiveKitConfig) {
    this.config = config;
  }

  async createRoomToken(request: CreateRoomTokenRequest): Promise<CreateRoomTokenResponse> {
    const at = new AccessToken(this.config.apiKey, this.config.apiSecret);

    at.identity = request.identity;
    at.name = request.name;
    at.metadata = JSON.stringify(request.metadata);

    // Default permissions
    const canPublish = request.canPublish ?? true;
    const canPublishData = request.canPublishData ?? true;
    const canSubscribe = request.canSubscribe ?? true;

    at.addGrant({
      room: request.metadata.roomName as string,
      roomJoin: true,
      canPublish,
      canPublishData,
      canSubscribe,
    });

    const token = await at.toJwt();

    return {
      token,
      identity: request.identity,
    };
  }

  async createRoom(request: CreateRoomRequest): Promise<CreateRoomResponse> {
    // LiveKit rooms are created on first participant join, but we return success here
    // to signal that the room name is reserved/ready for the interview
    return {
      roomName: request.roomName,
    };
  }

  async listParticipants(roomName: string): Promise<Array<{ identity: string; name: string }>> {
    // Placeholder: LiveKit provides webhook events for real-time participant tracking
    // Full implementation would require maintaining room state or polling the LiveKit API
    return [];
  }

  async removeParticipant(roomName: string, participantIdentity: string): Promise<void> {
    // Placeholder: Participant removal is typically handled via LiveKit webhooks
    // or admin API if real-time enforcement is needed
  }

  async deleteRoom(roomName: string): Promise<void> {
    // Placeholder: Room cleanup happens automatically when all participants leave
    // Real cleanup can be enforced via the LiveKit admin API if needed
  }
}
