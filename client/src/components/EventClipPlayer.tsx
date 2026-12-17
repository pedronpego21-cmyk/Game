import React from 'react';
import { FullscreenVideoOverlay } from './FullscreenVideoPlayer';

export type GameEventClipKey =
  | 'kill'
  | 'kill_2'
  | 'kill_3'
  | 'saved'
  | 'fired_assassin'
  | 'witness'
  | 'tie_skip'
  | 'meeting_alarm'
  | 'blackout'
  | 'interrogation'
  | 'win_employees'
  | 'win_assassins';

export const KILL_CLIP_KEYS: GameEventClipKey[] = ['kill', 'kill_2', 'kill_3'];

export function pickRandomKillClip(lastClip?: GameEventClipKey | null): GameEventClipKey {
  const pool = lastClip ? KILL_CLIP_KEYS.filter((k) => k !== lastClip) : KILL_CLIP_KEYS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const EVENT_CLIP_META: Record<
  GameEventClipKey,
  { src: string; badge: string; title: string }
> = {
  kill: {
    src: '/media/events/kill.mp4',
    badge: 'OCORRÊNCIA NO EXPEDIENTE',
    title: 'Um colega foi afastado permanentemente!',
  },
  kill_2: {
    src: '/media/events/kill_2.mp4',
    badge: 'OCORRÊNCIA NO EXPEDIENTE',
    title: 'Ataque surpresa no arquivo da firma!',
  },
  kill_3: {
    src: '/media/events/kill_3.mp4',
    badge: 'OCORRÊNCIA NO EXPEDIENTE',
    title: 'Emboscada silenciosa na sala reservada!',
  },
  saved: {
    src: '/media/events/saved.mp4',
    badge: 'ATENDIMENTO MÉDICO',
    title: 'O Médico bloqueou o ataque e salvou a vítima!',
  },
  fired_assassin: {
    src: '/media/events/fired_assassin.mp4',
    badge: 'DECISÃO DO RH',
    title: 'Demissão confirmada pela firma!',
  },
  witness: {
    src: '/media/events/witness.mp4',
    badge: 'MOVIMENTAÇÃO SUSPEITA',
    title: 'Hora dos Álibis — quem viu o quê no corredor?',
  },
  tie_skip: {
    src: '/media/events/tie_skip.mp4',
    badge: 'SEM CONSENSO',
    title: 'Ninguém foi demitido nesta rodada!',
  },
  meeting_alarm: {
    src: '/media/events/meeting_alarm.mp4',
    badge: 'CONVOCAÇÃO GERAL',
    title: 'Reunião da Firma iniciada!',
  },
  blackout: {
    src: '/media/events/blackout.mp4',
    badge: 'QUEDA DE ENERGIA',
    title: 'As luzes da firma se apagaram!',
  },
  interrogation: {
    src: '/media/events/interrogation.mp4',
    badge: 'AUDITORIA INTERNA',
    title: 'Interrogatório em andamento!',
  },
  win_employees: {
    src: '/media/events/win_employees.mp4',
    badge: 'CASO ENCERRADO',
    title: 'Os Funcionários venceram!',
  },
  win_assassins: {
    src: '/media/events/win_assassins.mp4',
    badge: 'DOMÍNIO DA FIRMA',
    title: 'Os Assassinos venceram!',
  },
};

export const EventClipOverlay: React.FC<{
  clipKey: GameEventClipKey;
  tvMuted: boolean;
  onDone: () => void;
}> = ({ clipKey, tvMuted, onDone }) => {
  const meta = EVENT_CLIP_META[clipKey];
  return (
    <FullscreenVideoOverlay
      src={meta.src}
      badge={meta.badge}
      title={meta.title}
      muted={tvMuted}
      controls={false}
      autoCloseMs={KILL_CLIP_KEYS.includes(clipKey) ? 6200 : 5200}
      closeLabel="Pular"
      onEnded={onDone}
      onClose={onDone}
    />
  );
};
