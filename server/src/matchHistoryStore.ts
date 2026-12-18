import fs from 'fs/promises';
import path from 'path';

export interface MatchHistoryRecord {
  id: string;
  roomCode: string;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  host: { id: string; name: string; isBot: boolean } | null;
  winner: 'employees' | 'assassins';
  winReason: string | null;
  winningPlayers: Array<{ id: string; name: string; avatar: string; isBot: boolean }>;
  players: Array<{
    id: string; name: string; avatar: string; isBot: boolean;
    role: string | null; aliveAtEnd: boolean;
  }>;
  playerCount: number;
  rounds: number;
}

const historyFile = process.env.MATCH_HISTORY_FILE
  ? path.resolve(process.env.MATCH_HISTORY_FILE)
  : path.resolve(process.cwd(), 'data', 'match-history.jsonl');

let writeQueue: Promise<void> = Promise.resolve();

async function readRecords(): Promise<MatchHistoryRecord[]> {
  try {
    const content = await fs.readFile(historyFile, 'utf8');
    return content.split('\n').filter(Boolean).flatMap((line) => {
      try { return [JSON.parse(line) as MatchHistoryRecord]; }
      catch { return []; }
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

export async function saveMatchRecord(record: MatchHistoryRecord): Promise<void> {
  const operation = writeQueue.then(async () => {
    const records = await readRecords();
    if (records.some((existing) => existing.id === record.id)) return;
    await fs.mkdir(path.dirname(historyFile), { recursive: true });
    await fs.appendFile(historyFile, JSON.stringify(record) + '\n', 'utf8');
  });
  writeQueue = operation.catch(() => undefined);
  return operation;
}

export async function getMatchHistory(limit = 100) {
  const records = (await readRecords()).sort(
    (a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt)
  );
  const playerStats = new Map<string, {
    playerId: string; name: string; gamesPlayed: number; wins: number; isBot: boolean;
  }>();
  const hostStats = new Map<string, {
    hostId: string; name: string; gamesHosted: number; wins: number;
  }>();

  for (const match of records) {
    for (const player of match.players) {
      const stat = playerStats.get(player.id) ?? {
        playerId: player.id, name: player.name, gamesPlayed: 0, wins: 0, isBot: player.isBot,
      };
      stat.gamesPlayed += 1;
      if (match.winningPlayers.some((winner) => winner.id === player.id)) stat.wins += 1;
      playerStats.set(player.id, stat);
    }
    if (match.host) {
      const stat = hostStats.get(match.host.id) ?? {
        hostId: match.host.id, name: match.host.name, gamesHosted: 0, wins: 0,
      };
      stat.gamesHosted += 1;
      if (match.winningPlayers.some((winner) => winner.id === match.host?.id)) stat.wins += 1;
      hostStats.set(match.host.id, stat);
    }
  }

  return {
    totalMatches: records.length,
    matches: records.slice(0, Math.max(1, Math.min(200, limit))),
    playerLeaderboard: [...playerStats.values()].sort(
      (a, b) => b.wins - a.wins || b.gamesPlayed - a.gamesPlayed
    ),
    hostLeaderboard: [...hostStats.values()].sort(
      (a, b) => b.gamesHosted - a.gamesHosted || b.wins - a.wins
    ),
  };
}
