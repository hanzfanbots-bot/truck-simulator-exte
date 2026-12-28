import { RouteId, TruckConfig } from './types';

export type MpAuthType = 'google' | 'guest';

export interface RemoteTruckState {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  roll: number;
  pitch: number;
  lightsOn: boolean;
  braking: boolean;
  reversing: boolean;
  stroboOn: boolean;
  doorOpen: boolean;
  teloletActive: boolean;
}

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  authType: MpAuthType;
  config: TruckConfig;
  state: RemoteTruckState;
}

export interface ConvoyRoomSummary {
  roomId: string;
  routeId: RouteId;
  playerCount: number;
  maxPlayers: number;
  hostName: string | null;
  isDefault: boolean;
}

export interface ConvoyChatMessage {
  id: string;
  playerId: string;
  name: string;
  authType: MpAuthType;
  text: string;
  ts: number;
}

export interface MultiplayerEvents {
  onConnectionChange: (connected: boolean) => void;
  onRoomsUpdate: (rooms: ConvoyRoomSummary[]) => void;
  onJoined: (data: { roomId: string; routeId: RouteId; selfId: string; players: RemotePlayerSnapshot[] }) => void;
  onPlayerJoined: (player: RemotePlayerSnapshot) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayerState: (playerId: string, state: RemoteTruckState) => void;
  onPlayerConfig: (playerId: string, config: TruckConfig) => void;
  onPlayerTelolet: (data: { playerId: string; name: string; teloletId: string }) => void;
  onChatMessage: (msg: ConvoyChatMessage) => void;
  onError: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private events: MultiplayerEvents;
  private closedManually = false;
  private reconnectTimer: number | null = null;
  private pendingJoin: {
    roomId: string;
    routeId: RouteId;
    player: { id: string; name: string; authType: MpAuthType; config: TruckConfig };
  } | null = null;
  public activeRoomId: string | null = null;
  public selfId: string | null = null;

  constructor(events: MultiplayerEvents) {
    this.events = events;
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closedManually = false;
    try {
      const ws = new WebSocket(this.getWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        this.events.onConnectionChange(true);
        ws.send(JSON.stringify({ type: 'list_rooms' }));
        if (this.pendingJoin) {
          ws.send(JSON.stringify({ type: 'join', ...this.pendingJoin }));
        }
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const type = msg.type;
        if (type === 'rooms') {
          this.events.onRoomsUpdate((msg.rooms as ConvoyRoomSummary[]) || []);
        } else if (type === 'joined') {
          this.activeRoomId = String(msg.roomId || '');
          this.selfId = String(msg.selfId || '');
          this.events.onJoined({
            roomId: this.activeRoomId,
            routeId: (msg.routeId as RouteId) || 'pantura',
            selfId: this.selfId,
            players: (msg.players as RemotePlayerSnapshot[]) || [],
          });
        } else if (type === 'player:joined') {
          this.events.onPlayerJoined(msg.player as RemotePlayerSnapshot);
        } else if (type === 'player:left') {
          this.events.onPlayerLeft(String(msg.playerId || ''));
        } else if (type === 'player:state') {
          this.events.onPlayerState(String(msg.playerId || ''), msg.state as RemoteTruckState);
        } else if (type === 'player:config') {
          this.events.onPlayerConfig(String(msg.playerId || ''), msg.config as TruckConfig);
        } else if (type === 'player:telolet') {
          this.events.onPlayerTelolet({
            playerId: String(msg.playerId || ''),
            name: String(msg.name || 'Sopir'),
            teloletId: String(msg.teloletId || 'basuri_v3'),
          });
        } else if (type === 'chat:msg') {
          this.events.onChatMessage(msg as unknown as ConvoyChatMessage);
        } else if (type === 'error') {
          this.events.onError(String(msg.message || 'Gangguan koneksi room.'));
        }
      };

      ws.onclose = () => {
        this.events.onConnectionChange(false);
        this.ws = null;
        if (!this.closedManually) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.events.onConnectionChange(false);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedManually) this.connect();
    }, 2500);
  }

  public requestRooms() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'list_rooms' }));
    }
  }

  public joinRoom(payload: {
    roomId: string;
    routeId: RouteId;
    player: { id: string; name: string; authType: MpAuthType; config: TruckConfig };
  }) {
    this.pendingJoin = payload;
    this.connect();
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'join', ...payload }));
    }
  }

  public leaveRoom() {
    this.pendingJoin = null;
    this.activeRoomId = null;
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave' }));
    }
  }

  public sendState(state: RemoteTruckState) {
    if (!this.activeRoomId || this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'state', state }));
  }

  public sendConfig(config: TruckConfig) {
    if (this.pendingJoin) this.pendingJoin.player.config = config;
    if (!this.activeRoomId || this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'config', config }));
  }

  public sendTelolet(teloletId: string) {
    if (!this.activeRoomId || this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'telolet', teloletId }));
  }

  public sendChat(text: string) {
    if (!this.activeRoomId || this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat', text }));
  }

  public dispose() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
