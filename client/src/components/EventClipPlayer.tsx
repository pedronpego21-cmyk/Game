import React, { useEffect, useRef, useState } from 'react';

export type GameEventClipKey =
  | 'kill'
  | 'saved'
  | 'fired_assassin'
  | 'witness'
  | 'tie_skip'
  | 'meeting_alarm'
  | 'blackout'
  | 'interrogation'
  | 'win_employees'
  | 'win_assassins';

export const EVENT_CLIP_META: Record<
  GameEventClipKey,
  { src: string; badge: string; title: string }
> = {
  kill: {
    src: '/media/events/kill.mp4',
    badge: 'OCORRÊNCIA NO EXPEDIENTE',
    title: 'Um colega foi afastado permanentemente!',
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const [needsUnmute, setNeedsUnmute] = useState(false);
  const meta = EVENT_CLIP_META[clipKey];

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.muted = tvMuted;
    video.play().catch(() => {
      video.muted = true;
      setNeedsUnmute(true);
      video.play().catch(() => {});
    });

    // Safety fallback in case browser fails to fire ended
    const fallback = setTimeout(() => onDoneRef.current(), 5200);
    return () => clearTimeout(fallback);
  }, [clipKey]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = tvMuted;
    }
  }, [tvMuted]);

  return (
    <div className="modal-backdrop" style={{ zIndex: 80 }}>
      <div
        className="cartoon-box dark col-gap"
        style={{
          width: '100%',
          maxWidth: 820,
          borderColor: '#ef4444',
          boxShadow: '0 0 42px rgba(220, 38, 38, 0.55)',
          padding: 16,
        }}
      >
        <div className="row-gap" style={{ justifyContent: 'space-between' }}>
          <div>
            <span className="pill red">{meta.badge}</span>
            <h2 style={{ fontSize: 22, marginTop: 6 }}>{meta.title}</h2>
          </div>
          <div className="row-gap">
            {needsUnmute && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.muted = false;
                    setNeedsUnmute(false);
                  }
                }}
              >
                🔊 Som
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={onDone}>
              Fechar
            </button>
          </div>
        </div>

        <video
          ref={videoRef}
          src={meta.src}
          playsInline
          onEnded={onDone}
          style={{
            width: '100%',
            borderRadius: 10,
            border: '2px solid #7f1d1d',
            background: '#000',
          }}
        />
      </div>
    </div>
  );
};

export const InlineEventClip: React.FC<{
  clipKey: GameEventClipKey;
  tvMuted: boolean;
}> = ({ clipKey, tvMuted }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const meta = EVENT_CLIP_META[clipKey];

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = tvMuted;
    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
  }, [clipKey, tvMuted]);

  return (
    <video
      ref={videoRef}
      src={meta.src}
      playsInline
      controls
      style={{
        width: '100%',
        maxWidth: 680,
        margin: '14px auto 0',
        display: 'block',
        borderRadius: 10,
        border: '2px solid #e6d5b8',
        background: '#000',
      }}
    />
  );
};
