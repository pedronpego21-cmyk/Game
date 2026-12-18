import React, { useState } from 'react';
import { PlayerGameState, RoomId } from '@shared/types';
import { ROOM_LIST_CLIENT, ROOMS_CLIENT } from '../data/catalog';

type RunAction = (event: string, payload?: unknown) => Promise<{ ok: boolean; error?: string } | undefined>;

interface GhostPanelProps {
  playerState: PlayerGameState;
  runAction: RunAction;
}

const QUICK_HINTS = [
  'Fiquem de olho na Diretoria',
  'Alguém sumiu depois do blackout',
  'Não confiem em quem foi rápido demais',
  'Perguntem sobre os álibis',
];

/** Poderes do fantasma: cochichar uma dica anônima e assombrar um cômodo (1x cada por rodada). */
export const GhostPanel: React.FC<GhostPanelProps> = ({ playerState, runAction }) => {
  const { ghostPowers } = playerState;
  const livingOthers = playerState.players.filter((p) => p.alive && p.id !== playerState.selfId);
  const [targetId, setTargetId] = useState('');
  const [text, setText] = useState('');
  const [hauntRoom, setHauntRoom] = useState<RoomId>('copa');

  if (!ghostPowers.isGhost || playerState.phase === 'fim') return null;

  const effectiveTarget = targetId || livingOthers[0]?.id || '';

  const sendWhisper = async () => {
    if (!effectiveTarget || !text.trim()) return;
    const res = await runAction('ghost:whisper', { targetId: effectiveTarget, text });
    if (res?.ok) setText('');
  };

  return (
    <div className="cartoon-box col-gap" style={{ background: '#13111a', borderColor: '#6d5fb0', padding: 12 }}>
      <strong>👻 Poderes de Fantasma</strong>

      <div className="col-gap" style={{ gap: 6 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#cfc6f5' }}>🗣️ Cochichar (anônimo, 1x por rodada)</div>
        {ghostPowers.canWhisper ? (
          <>
            <select
              className="select-field"
              value={effectiveTarget}
              onChange={(e) => setTargetId(e.target.value)}
            >
              {livingOthers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              className="input-field"
              value={text}
              maxLength={80}
              onChange={(e) => setText(e.target.value)}
              placeholder="Uma dica curta para quem ainda está vivo..."
            />
            <div className="row-wrap" style={{ gap: 5 }}>
              {QUICK_HINTS.map((hint) => (
                <button
                  key={hint}
                  type="button"
                  className="btn-ghost"
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => setText(hint)}
                >
                  {hint}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-secondary"
              disabled={!effectiveTarget || !text.trim()}
              onClick={sendWhisper}
            >
              Cochichar 👻
            </button>
          </>
        ) : (
          <div style={{ fontSize: 12.5, color: '#9d93c9', fontWeight: 700 }}>
            {playerState.phase === 'expediente' || playerState.phase === 'alibi' || playerState.phase === 'reuniao'
              ? 'Você já cochichou nesta rodada.'
              : 'Dá para cochichar no Expediente, no Álibi e na Reunião.'}
          </div>
        )}
      </div>

      <div className="col-gap" style={{ gap: 6 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#cfc6f5' }}>🕯️ Assombrar um cômodo (1x por rodada)</div>
        {ghostPowers.canHaunt ? (
          <div className="row-gap">
            <select
              className="select-field"
              value={hauntRoom}
              onChange={(e) => setHauntRoom(e.target.value as RoomId)}
            >
              {ROOM_LIST_CLIENT.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => runAction('ghost:haunt', { roomId: hauntRoom })}
            >
              Assombrar
            </button>
          </div>
        ) : (
          <div style={{ fontSize: 12.5, color: '#9d93c9', fontWeight: 700 }}>
            {playerState.phase === 'expediente'
              ? 'Você já assombrou um cômodo nesta rodada.'
              : 'Só dá para assombrar durante o Expediente.'}
          </div>
        )}
        {playerState.hauntedRooms.length > 0 && (
          <div style={{ fontSize: 12, color: '#b8a68a', fontWeight: 700 }}>
            Assombrados agora: {playerState.hauntedRooms.map((id) => ROOMS_CLIENT[id].name).join(', ')}
          </div>
        )}
      </div>
    </div>
  );
};

/** Caixa de entrada dos vivos: cochichos de fantasmas e aviso de cômodo assombrado. */
export const GhostWhispersInbox: React.FC<{ playerState: PlayerGameState }> = ({ playerState }) => {
  if (!playerState.self.alive) return null;
  if (playerState.phase === 'lobby' || playerState.phase === 'trailer' || playerState.phase === 'fim') return null;

  const whispers = playerState.ghostWhispers;
  const inHauntedRoom =
    playerState.phase === 'expediente' &&
    playerState.currentRoomId !== null &&
    playerState.hauntedRooms.includes(playerState.currentRoomId);

  if (whispers.length === 0 && !inHauntedRoom) return null;

  return (
    <div className="cartoon-box col-gap" style={{ background: '#13111a', borderColor: '#6d5fb0', padding: 10 }}>
      {inHauntedRoom && playerState.currentRoomId && (
        <div style={{ fontWeight: 800, color: '#cfc6f5' }}>
          🕯️ Um arrepio percorre {ROOMS_CLIENT[playerState.currentRoomId].name}... algum fantasma está por aqui.
        </div>
      )}
      {whispers.length > 0 && (
        <>
          <strong style={{ fontSize: 13 }}>👻 Cochichos do além</strong>
          {[...whispers].reverse().slice(0, 4).map((w) => (
            <div key={w.id} style={{ fontSize: 13.5, fontWeight: 700, color: '#e6e0ff' }}>
              <span style={{ color: '#9d93c9' }}>R{w.round} •</span> “{w.text}”
            </div>
          ))}
        </>
      )}
    </div>
  );
};
