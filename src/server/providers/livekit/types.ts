export interface LiveKitConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
}

export interface CreateRoomTokenRequest {
  identity: string;
  name: string;
  metadata: Record<string, string | number | boolean>;
  canPublish?: boolean;
  canPublishData?: boolean;
  canSubscribe?: boolean;
}

export interface CreateRoomTokenResponse {
  token: string;
  identity: string;
}

export interface CreateRoomRequest {
  roomName: string;
  maxParticipants?: number;
  metadata?: Record<string, string>;
}

export interface CreateRoomResponse {
  roomName: string;
}

export interface VideoProvider {
  createRoomToken(request: CreateRoomTokenRequest): Promise<CreateRoomTokenResponse>;
  createRoom(request: CreateRoomRequest): Promise<CreateRoomResponse>;
  listParticipants(roomName: string): Promise<Array<{ identity: string; name: string }>>;
  removeParticipant(roomName: string, participantIdentity: string): Promise<void>;
  deleteRoom(roomName: string): Promise<void>;
}
