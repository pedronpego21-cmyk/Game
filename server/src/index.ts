import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import { AvatarId, CaseReportTag, GameRules, ItemId, RoomId } from '../../shared/types.js';
import { GameRoom } from './gameEngine.js';
import { getMatchHistory, saveMatchRecord } from './matchHistoryStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const CLIENT_PORT = Number(process.env.CLIENT_PORT || 5173);

function getLanIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    const list = interfaces[name];
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

function generateRoomCode(existing: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  // Pings mais frequentes mantêm a conexão viva em proxies (Render) e toleram oscilações de Wi-Fi/4G
  pingInterval: 10000,
  pingTimeout: 30000,
  // Ao reconectar rápido, o socket.io recupera a sessão e mensagens perdidas
  connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000, skipMiddlewares: true },
});

// Tempo de tolerância antes de marcar um jogador como offline (evita "piscar" em quedas curtas)
const DISCONNECT_GRACE_MS = 8000;
const pendingDisconnects = new Map<string, NodeJS.Timeout>();

function playerHasLiveSocket(roomCode: string, playerId: string, exceptSocketId?: string): boolean {
  for (const [sid, m] of socketMeta.entries()) {
    if (sid === exceptSocketId) continue;
    if (m.kind === 'player' && m.roomCode === roomCode && m.playerId === playerId && io.sockets.sockets.has(sid)) {
      return true;
    }
  }
  return false;
}

const rooms = new Map<string, GameRoom>();
const socketMeta = new Map<
  string,
  { roomCode: string; kind: 'tv' | 'player' | 'watcher'; playerId?: string }
>();

const clientDistCandidates = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../../../../client/dist'),
];
const clientDistDir = clientDistCandidates.find((p) => fs.existsSync(p)) ?? clientDistCandidates[0];
const hasBuiltClient = fs.existsSync(clientDistDir);

function getJoinUrlBase(reqHost?: string): string {
  const lanIp = getLanIp();
  if (hasBuiltClient) {
    if (reqHost && !reqHost.includes('localhost') && !reqHost.includes('127.0.0.1')) {
      return `http://${reqHost}`;
    }
    return `http://${lanIp}:${PORT}`;
  }
  return `http://${lanIp}:${CLIENT_PORT}`;
}

function broadcastRoomState(roomCode: string): void {
  const room = rooms.get(roomCode);
  if (!room) return;

  const matchRecord = room.getMatchHistoryRecord();
  if (matchRecord) {
    void saveMatchRecord(matchRecord).catch((error) => {
      console.error('Não foi possível salvar o histórico da partida:', error);
    });
  }

  const tvState = room.getTvState();
  const lobbyMeta = room.getLobbyMeta();
  for (const [socketId, meta] of socketMeta.entries()) {
    if (meta.roomCode !== roomCode) continue;
    const sock = io.sockets.sockets.get(socketId);
    if (!sock) continue;

    if (meta.kind === 'tv') {
      sock.emit('tv:state', tvState);
    } else if (meta.kind === 'watcher') {
      sock.emit('lobby:meta', lobbyMeta);
    } else if (meta.kind === 'player' && meta.playerId) {
      const pState = room.getPlayerState(meta.playerId);
      if (pState) {
        sock.emit('player:state', pState);
      }
    }
  }
}

app.get('/api/history', async (req, res) => {
  try {
    const parsedLimit = Number.parseInt(String(req.query.limit ?? '100'), 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(200, Math.max(1, parsedLimit)) : 100;
    res.json(await getMatchHistory(limit));
  } catch (error) {
    console.error('Erro ao consultar histórico de partidas:', error);
    res.status(500).json({ error: 'Não foi possível consultar o histórico de partidas.' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, lanIp: getLanIp(), port: PORT });
});

app.post('/api/rooms', (req, res) => {
  const code = generateRoomCode(new Set(rooms.keys()));
  const joinBase = getJoinUrlBase(req.headers.host);
  const room = new GameRoom(code, joinBase, () => broadcastRoomState(code));
  rooms.set(code, room);
  res.json({ roomCode: code, joinUrl: `${joinBase}/play/${code}` });
});

app.get('/api/rooms/:code', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ error: 'Sala não encontrada.' });
    return;
  }
  res.json(room.getLobbyMeta());
});

io.on('connection', (socket: Socket) => {
  socket.on('tv:subscribe', (payload: { roomCode?: string }, ack?: (res: any) => void) => {
    const rawCode = payload?.roomCode?.trim().toUpperCase();
    const joinBase = getJoinUrlBase(socket.handshake.headers.host);

    let room: GameRoom | undefined;
    if (rawCode && rooms.has(rawCode)) {
      room = rooms.get(rawCode)!;
      room.setJoinUrlBase(joinBase);
    } else if (!rawCode) {
      const newCode = generateRoomCode(new Set(rooms.keys()));
      room = new GameRoom(newCode, joinBase, () => broadcastRoomState(newCode));
      rooms.set(newCode, room);
    } else {
      ack?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }

    socketMeta.set(socket.id, { roomCode: room.roomCode, kind: 'tv' });
    const state = room.getTvState();
    socket.emit('tv:state', state);
    ack?.({ ok: true, roomCode: room.roomCode, state });
  });

  socket.on('room:watchLobby', (payload: { roomCode?: string }, ack?: (res: any) => void) => {
    const code = payload?.roomCode?.trim().toUpperCase();
    const room = code ? rooms.get(code) : undefined;
    if (!room) {
      ack?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }
    const existing = socketMeta.get(socket.id);
    if (!existing || existing.kind === 'watcher') {
      socketMeta.set(socket.id, { roomCode: room.roomCode, kind: 'watcher' });
    }
    const meta = room.getLobbyMeta();
    socket.emit('lobby:meta', meta);
    ack?.({ ok: true, meta });
  });

  socket.on(
    'player:join',
    (
      payload: { roomCode: string; name: string; avatar: AvatarId; playerToken?: string },
      ack?: (res: any) => void
    ) => {
      const code = payload?.roomCode?.trim().toUpperCase();
      const room = code ? rooms.get(code) : undefined;
      if (!room) {
        ack?.({ ok: false, error: 'Sala não encontrada. Confira o código na TV.' });
        return;
      }

      const result = room.joinPlayer(payload.name || '', payload.avatar || 'avatar_1', payload.playerToken);
      if (!result.ok) {
        ack?.(result);
        return;
      }

      socketMeta.set(socket.id, {
        roomCode: room.roomCode,
        kind: 'player',
        playerId: result.playerId,
      });

      const pState = room.getPlayerState(result.playerId);
      if (pState) socket.emit('player:state', pState);
      ack?.({ ok: true, playerId: result.playerId, playerToken: result.playerToken, state: pState });
    }
  );

  socket.on(
    'player:reconnect',
    (payload: { roomCode: string; playerToken: string }, ack?: (res: any) => void) => {
      const code = payload?.roomCode?.trim().toUpperCase();
      const room = code ? rooms.get(code) : undefined;
      if (!room) {
        ack?.({ ok: false, error: 'Sala expirada ou inexistente.' });
        return;
      }
      const result = room.joinPlayer('', 'avatar_1', payload.playerToken);
      if (!result.ok) {
        ack?.(result);
        return;
      }
      socketMeta.set(socket.id, {
        roomCode: room.roomCode,
        kind: 'player',
        playerId: result.playerId,
      });
      const pState = room.getPlayerState(result.playerId);
      if (pState) socket.emit('player:state', pState);
      ack?.({ ok: true, state: pState });
    }
  );

  const withPlayerRoom = (
    handler: (room: GameRoom, playerId: string) => { ok: boolean; error?: string },
    ack?: (res: any) => void
  ) => {
    const meta = socketMeta.get(socket.id);
    if (!meta || meta.kind !== 'player' || !meta.playerId) {
      ack?.({ ok: false, error: 'Jogador não autenticado.' });
      return;
    }
    const room = rooms.get(meta.roomCode);
    if (!room) {
      ack?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }
    const res = handler(room, meta.playerId);
    ack?.(res);
  };

  socket.on('host:rules', (partial: Partial<GameRules>, ack) =>
    withPlayerRoom((room, pid) => room.updateRules(pid, partial), ack)
  );

  socket.on('host:addBots', (payload: { targetTotal?: number }, ack) =>
    withPlayerRoom((room, pid) => room.addBots(pid, payload?.targetTotal ?? 6), ack)
  );

  socket.on('host:removeBots', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.removeBots(pid), ack)
  );

  socket.on('host:start', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.startGame(pid), ack)
  );

  socket.on('host:skipTrailer', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.skipTrailer(pid), ack)
  );

  socket.on('tv:trailerEnded', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    if (meta && meta.kind === 'tv') {
      const room = rooms.get(meta.roomCode);
      room?.completeTrailerFromTv();
    }
    ack?.({ ok: true });
  });

  socket.on('tv:skipTrailer', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    if (meta && meta.kind === 'tv') {
      const room = rooms.get(meta.roomCode);
      room?.completeTrailerFromTv();
    }
    ack?.({ ok: true });
  });

  socket.on('tv:updateRules', (partial: Partial<GameRules>, ack) => {
    const meta = socketMeta.get(socket.id);
    if (!meta || meta.kind !== 'tv') {
      ack?.({ ok: false, error: 'Apenas a tela da TV pode usar este canal.' });
      return;
    }
    const room = rooms.get(meta.roomCode);
    if (!room) {
      ack?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }
    ack?.(room.updateRulesFromTv(partial));
  });

  socket.on('player:leaveLobby', (_payload, ack) =>
    withPlayerRoom((room, pid) => {
      const res = room.leaveLobby(pid);
      if (res.ok) {
        socketMeta.set(socket.id, { roomCode: room.roomCode, kind: 'watcher' });
        socket.emit('lobby:meta', room.getLobbyMeta());
      }
      return res;
    }, ack)
  );

  socket.on('host:playAgain', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.playAgain(pid), ack)
  );

  socket.on('host:rematch', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.rematch(pid), ack)
  );

  const withTvRoom = (
    handler: (room: GameRoom) => { ok: boolean; error?: string },
    ack?: (res: any) => void
  ) => {
    const meta = socketMeta.get(socket.id);
    if (!meta || meta.kind !== 'tv') {
      ack?.({ ok: false, error: 'Apenas a tela da TV pode usar este canal.' });
      return;
    }
    const room = rooms.get(meta.roomCode);
    if (!room) {
      ack?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }
    ack?.(handler(room));
  };

  socket.on('tv:rematch', (_payload, ack) => withTvRoom((room) => room.rematchFromTv(), ack));

  socket.on('tv:backToLobby', (_payload, ack) =>
    withTvRoom((room) => room.backToLobbyFromTv(), ack)
  );

  socket.on('ghost:whisper', (payload: { targetId: string; text: string }, ack) =>
    withPlayerRoom(
      (room, pid) => room.ghostWhisper(pid, payload?.targetId, String(payload?.text ?? '')),
      ack
    )
  );

  socket.on('ghost:haunt', (payload: { roomId: RoomId }, ack) =>
    withPlayerRoom((room, pid) => room.ghostHaunt(pid, payload?.roomId), ack)
  );

  socket.on('host:extendMeeting', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.extendMeeting(pid), ack)
  );

  socket.on('player:selectRoom', (payload: { roomId: RoomId; actionLabel?: string }, ack) =>
    withPlayerRoom((room, pid) => room.selectRoom(pid, payload.roomId, payload.actionLabel), ack)
  );

  socket.on('player:pickupItem', (payload: { itemId: ItemId }, ack) =>
    withPlayerRoom((room, pid) => room.pickupItem(pid, payload.itemId), ack)
  );

  socket.on('player:dropItem', (payload: { itemId: ItemId }, ack) =>
    withPlayerRoom((room, pid) => room.dropItem(pid, payload.itemId), ack)
  );

  socket.on('player:completeQuest', (payload: { questId: string }, ack) =>
    withPlayerRoom((room, pid) => room.completeQuest(pid, payload.questId), ack)
  );

  socket.on('player:readyExpediente', (_payload, ack) =>
    withPlayerRoom((room, pid) => {
      room.markReadyExpediente(pid);
      return { ok: true };
    }, ack)
  );

  socket.on('doctor:protect', (payload: { targetId: string }, ack) =>
    withPlayerRoom((room, pid) => room.doctorProtect(pid, payload.targetId), ack)
  );

  socket.on('assassin:useDisjuntor', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.useDisjuntor(pid), ack)
  );

  socket.on('assassin:setBluff', (payload: { items: ItemId[] }, ack) =>
    withPlayerRoom((room, pid) => room.setBluffItems(pid, payload.items || []), ack)
  );

  socket.on('assassin:toggleClonedBadge', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.toggleClonedBadge(pid), ack)
  );

  socket.on('assassin:chat', (payload: { text: string }, ack) =>
    withPlayerRoom((room, pid) => room.sendAssassinChat(pid, payload.text || ''), ack)
  );

  socket.on('assassin:attack', (payload: { targetId: string }, ack) =>
    withPlayerRoom((room, pid) => room.performAttack(pid, payload.targetId), ack)
  );

  socket.on('player:submitAlibi', (payload: { roomId: RoomId; actionText: string }, ack) =>
    withPlayerRoom((room, pid) => room.submitAlibi(pid, payload.roomId, payload.actionText || ''), ack)
  );

  socket.on('detective:interrogate', (payload: { targetId: string }, ack) =>
    withPlayerRoom((room, pid) => room.interrogatePlayer(pid, payload.targetId), ack)
  );

  socket.on(
    'player:playCard',
    (
      payload: {
        cardId: string;
        targetPlayerId?: string;
        targetRoomId?: RoomId;
        itemId?: ItemId;
        questionText?: string;
      },
      ack
    ) =>
      withPlayerRoom(
        (room, pid) =>
          room.playCard(pid, payload.cardId, {
            targetPlayerId: payload.targetPlayerId,
            targetRoomId: payload.targetRoomId,
            itemId: payload.itemId,
            questionText: payload.questionText,
          }),
        ack
      )
  );

  socket.on('player:toggleEndMeeting', (_payload, ack) =>
    withPlayerRoom((room, pid) => room.toggleEndMeeting(pid), ack)
  );

  socket.on('player:vote', (payload: { targetId: string | 'skip' }, ack) =>
    withPlayerRoom((room, pid) => room.castVote(pid, payload.targetId), ack)
  );

  socket.on(
    'player:addReport',
    (payload: { targetId: string; tag: CaseReportTag; text: string }, ack) =>
      withPlayerRoom(
        (room, pid) => room.addReport(pid, payload.targetId, payload.tag, payload.text || ''),
        ack
      )
  );

  socket.on('disconnect', () => {
    const meta = socketMeta.get(socket.id);
    socketMeta.delete(socket.id);
    if (meta && meta.kind === 'player' && meta.playerId) {
      const { roomCode, playerId } = meta;
      // Se o jogador já reconectou em outro socket (conexão nova), não marca como offline
      if (playerHasLiveSocket(roomCode, playerId)) return;
      const key = `${roomCode}:${playerId}`;
      const prev = pendingDisconnects.get(key);
      if (prev) clearTimeout(prev);
      pendingDisconnects.set(
        key,
        setTimeout(() => {
          pendingDisconnects.delete(key);
          if (playerHasLiveSocket(roomCode, playerId)) return;
          rooms.get(roomCode)?.disconnectPlayer(playerId);
        }, DISCONNECT_GRACE_MS)
      );
    }
  });
});

if (hasBuiltClient) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  console.log(`Reunião da Firma servidor ativo em http://localhost:${PORT}`);
  console.log(`Acesso na rede local (Wi-Fi): http://${lanIp}:${PORT}`);
});
