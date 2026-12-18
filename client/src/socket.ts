import { io, Socket } from 'socket.io-client';

const STORAGE_KEY_PREFIX = 'project_assassin_token_';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io({
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 3000,
      timeout: 20000,
    });
  }
  return socketInstance;
}

export function emitAck<T = any>(event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve) => {
    getSocket().emit(event, payload ?? {}, (res: T) => {
      resolve(res);
    });
  });
}

export function savePlayerToken(roomCode: string, token: string): void {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${roomCode.toUpperCase()}`, token);
  } catch {
    // ignore storage errors
  }
}

export function loadPlayerToken(roomCode: string): string | null {
  try {
    return localStorage.getItem(`${STORAGE_KEY_PREFIX}${roomCode.toUpperCase()}`);
  } catch {
    return null;
  }
}

export function clearPlayerToken(roomCode: string): void {
  try {
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}${roomCode.toUpperCase()}`);
  } catch {
    // ignore
  }
}
