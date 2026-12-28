import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type RouteId = 'pantura' | 'tol' | 'kota_malam' | 'pegunungan';
type AuthType = 'google' | 'guest';

interface TruckConfig {
  livery: string;
  chassis: string;
  frontBumper: string;
  rearBumper: string;
  strobo: string;
  velg: string;
  telolet: string;
}

interface RemoteTruckState {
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

interface RoomPlayer {
  id: string;
  name: string;
  authType: AuthType;
  config: TruckConfig;
  state: RemoteTruckState;
  ws: WebSocket;
  lastChatAt: number;
}

interface ConvoyRoom {
  roomId: string;
  routeId: RouteId;
  maxPlayers: number;
  isDefault: boolean;
  players: Map<string, RoomPlayer>;
}

const VALID_ROUTES = new Set<RouteId>(['pantura', 'tol', 'kota_malam', 'pegunungan']);
const DEFAULT_ROOM_SPECS: Array<{ roomId: string; routeId: RouteId }> = [
  { roomId: 'PANTURA-1', routeId: 'pantura' },
  { roomId: 'TOL-TRANS-1', routeId: 'tol' },
  { roomId: 'MALAM-1', routeId: 'kota_malam' },
  { roomId: 'PUNCAK-1', routeId: 'pegunungan' },
];

const rooms = new Map<string, ConvoyRoom>();
for (const spec of DEFAULT_ROOM_SPECS) {
  rooms.set(spec.roomId, {
    roomId: spec.roomId,
    routeId: spec.routeId,
    maxPlayers: 12,
    isDefault: true,
    players: new Map(),
  });
}

function sanitizeString(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return cleaned.slice(0, maxLen) || fallback;
}

function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return 'PANTURA-1';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);
  return cleaned || 'PANTURA-1';
}

function sanitizeNum(raw: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeConfig(raw: unknown): TruckConfig {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const validChassis = new Set(['bak_terpal', 'box_kargo', 'sdd_jumbo']);
  const chassis = typeof obj.chassis === 'string' && validChassis.has(obj.chassis) ? obj.chassis : 'bak_terpal';
  return {
    livery: sanitizeString(obj.livery, 32, 'canter_kuning').replace(/[^a-zA-Z0-9_-]/g, '') || 'canter_kuning',
    chassis,
    frontBumper: sanitizeString(obj.frontBumper, 32, 'patriot').replace(/[^a-zA-Z0-9_-]/g, '') || 'patriot',
    rearBumper: sanitizeString(obj.rearBumper, 32, 'led_bar').replace(/[^a-zA-Z0-9_-]/g, '') || 'led_bar',
    strobo: sanitizeString(obj.strobo, 32, 'polisi').replace(/[^a-zA-Z0-9_-]/g, '') || 'polisi',
    velg: sanitizeString(obj.velg, 32, 'alcoa_chrome').replace(/[^a-zA-Z0-9_-]/g, '') || 'alcoa_chrome',
    telolet: sanitizeString(obj.telolet, 32, 'basuri_v3').replace(/[^a-zA-Z0-9_-]/g, '') || 'basuri_v3',
  };
}

function sanitizeState(raw: unknown): RemoteTruckState {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    x: sanitizeNum(obj.x, -12, 12, 1.9),
    z: sanitizeNum(obj.z, -5_000_000, 5_000_000, 0),
    yaw: sanitizeNum(obj.yaw, -Math.PI, Math.PI, 0),
    speed: sanitizeNum(obj.speed, -20, 50, 0),
    steer: sanitizeNum(obj.steer, -1.2, 1.2, 0),
    roll: sanitizeNum(obj.roll, -0.6, 0.6, 0),
    pitch: sanitizeNum(obj.pitch, -0.4, 0.4, 0),
    lightsOn: Boolean(obj.lightsOn),
    braking: Boolean(obj.braking),
    reversing: Boolean(obj.reversing),
    stroboOn: Boolean(obj.stroboOn),
    doorOpen: Boolean(obj.doorOpen),
    teloletActive: Boolean(obj.teloletActive),
  };
}

function getRoomSummaries() {
  const list = [];
  for (const room of rooms.values()) {
    const first = room.players.values().next().value as RoomPlayer | undefined;
    list.push({
      roomId: room.roomId,
      routeId: room.routeId,
      playerCount: room.players.size,
      maxPlayers: room.maxPlayers,
      hostName: first ? first.name : null,
      isDefault: room.isDefault,
    });
  }
  return list;
}

function serializePlayer(p: RoomPlayer) {
  return {
    id: p.id,
    name: p.name,
    authType: p.authType,
    config: p.config,
    state: p.state,
  };
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(room: ConvoyRoom, payload: Record<string, unknown>, excludeId?: string) {
  const raw = JSON.stringify(payload);
  for (const p of room.players.values()) {
    if (excludeId && p.id === excludeId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function leaveCurrentRoom(conn: { roomId: string | null; playerId: string | null }) {
  if (!conn.roomId || !conn.playerId) return;
  const room = rooms.get(conn.roomId);
  if (room) {
    const removed = room.players.delete(conn.playerId);
    if (removed) {
      broadcastToRoom(room, { type: 'player:left', playerId: conn.playerId });
    }
    if (!room.isDefault && room.players.size === 0) {
      rooms.delete(room.roomId);
    }
  }
  conn.roomId = null;
  conn.playerId = null;
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  // WebSocket server mounted at /ws on the same port 3000
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  const aliveMap = new WeakMap<WebSocket, boolean>();

  wss.on('connection', (ws: WebSocket) => {
    aliveMap.set(ws, true);
    const conn: { roomId: string | null; playerId: string | null } = { roomId: null, playerId: null };

    ws.on('pong', () => {
      aliveMap.set(ws, true);
    });

    // Send current room directory right away
    sendJson(ws, { type: 'rooms', rooms: getRoomSummaries() });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'list_rooms') {
        sendJson(ws, { type: 'rooms', rooms: getRoomSummaries() });
        return;
      }

      if (type === 'join') {
        leaveCurrentRoom(conn);
        const roomId = sanitizeRoomId(msg.roomId);
        const requestedRoute = typeof msg.routeId === 'string' && VALID_ROUTES.has(msg.routeId as RouteId)
          ? (msg.routeId as RouteId)
          : 'pantura';

        let room = rooms.get(roomId);
        if (!room) {
          if (rooms.size >= 60) {
            sendJson(ws, { type: 'error', message: 'Batas room konvoi sedang penuh.' });
            return;
          }
          room = {
            roomId,
            routeId: requestedRoute,
            maxPlayers: 12,
            isDefault: false,
            players: new Map(),
          };
          rooms.set(roomId, room);
        }

        if (room.players.size >= room.maxPlayers) {
          sendJson(ws, { type: 'error', message: `Room ${roomId} penuh (${room.maxPlayers}/${room.maxPlayers}).` });
          return;
        }

        const rawPlayer = (typeof msg.player === 'object' && msg.player !== null
          ? msg.player
          : {}) as Record<string, unknown>;

        const rawId = sanitizeString(rawPlayer.id, 64, '').replace(/[^a-zA-Z0-9_-]/g, '');
        const playerId = rawId || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        const name = sanitizeString(rawPlayer.name, 24, 'Sopir Exte');
        const authType: AuthType = rawPlayer.authType === 'google' ? 'google' : 'guest';
        const config = sanitizeConfig(rawPlayer.config);

        const spawnOffset = (room.players.size % 4) * 1.9 - 1.9;
        const player: RoomPlayer = {
          id: playerId,
          name,
          authType,
          config,
          state: {
            x: spawnOffset === 0 ? 1.9 : spawnOffset,
            z: -(room.players.size * 11),
            yaw: 0,
            speed: 0,
            steer: 0,
            roll: 0,
            pitch: 0,
            lightsOn: room.routeId === 'kota_malam',
            braking: false,
            reversing: false,
            stroboOn: true,
            doorOpen: false,
            teloletActive: false,
          },
          ws,
          lastChatAt: 0,
        };

        // Disconnect stale socket if same player ID re-joins
        const existing = room.players.get(playerId);
        if (existing && existing.ws !== ws) {
          existing.ws.close();
        }
        room.players.set(playerId, player);
        conn.roomId = roomId;
        conn.playerId = playerId;

        sendJson(ws, {
          type: 'joined',
          roomId: room.roomId,
          routeId: room.routeId,
          selfId: playerId,
          players: Array.from(room.players.values()).map(serializePlayer),
        });

        broadcastToRoom(room, { type: 'player:joined', player: serializePlayer(player) }, playerId);
        return;
      }

      if (!conn.roomId || !conn.playerId) return;
      const room = rooms.get(conn.roomId);
      const player = room?.players.get(conn.playerId);
      if (!room || !player) return;

      if (type === 'state') {
        player.state = sanitizeState(msg.state);
        broadcastToRoom(room, { type: 'player:state', playerId: player.id, state: player.state }, player.id);
      } else if (type === 'config') {
        player.config = sanitizeConfig(msg.config);
        broadcastToRoom(room, { type: 'player:config', playerId: player.id, config: player.config }, player.id);
      } else if (type === 'telolet') {
        const teloletId = sanitizeString(msg.teloletId, 32, 'basuri_v3').replace(/[^a-zA-Z0-9_-]/g, '');
        broadcastToRoom(room, {
          type: 'player:telolet',
          playerId: player.id,
          name: player.name,
          teloletId,
        }, player.id);
      } else if (type === 'chat') {
        const now = Date.now();
        if (now - player.lastChatAt < 700) return;
        const text = sanitizeString(msg.text, 140, '');
        if (!text) return;
        player.lastChatAt = now;
        broadcastToRoom(room, {
          type: 'chat:msg',
          id: `${now}_${player.id.slice(0, 6)}`,
          playerId: player.id,
          name: player.name,
          authType: player.authType,
          text,
          ts: now,
        });
      } else if (type === 'leave') {
        leaveCurrentRoom(conn);
        sendJson(ws, { type: 'rooms', rooms: getRoomSummaries() });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(conn);
    });

    ws.on('error', () => {
      leaveCurrentRoom(conn);
    });
  });

  // Periodic heartbeat to drop dead sockets
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (aliveMap.get(ws) === false) {
        ws.terminate();
        continue;
      }
      aliveMap.set(ws, false);
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => clearInterval(heartbeat));

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.join(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Truk Simulator Exte Gank server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
