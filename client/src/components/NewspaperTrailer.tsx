import React, { useEffect, useRef, useState } from 'react';
import { Volume2, X } from 'lucide-react';

interface NewspaperTrailerProps {
  src: string;
  roomCode?: string;
  muted?: boolean;
  closeLabel?: string;
  onEnded: () => void;
  onClose: () => void;
}

const FakeColumn: React.FC<{ lines: number; seed: number }> = ({ lines, seed }) => (
  <div className="nt-col">
    {Array.from({ length: lines }).map((_, i) => (
      <span key={i} className="nt-line" style={{ width: `${66 + ((i * 17 + seed * 11) % 34)}%` }} />
    ))}
  </div>
);

/**
 * Trailer de abertura dentro de um jornal, estilo "Profeta Diário":
 * a folha gira até a tela e o vídeo toca como uma foto em movimento na manchete.
 */
export const NewspaperTrailer: React.FC<NewspaperTrailerProps> = ({
  src,
  roomCode,
  muted = false,
  closeLabel = 'Pular Trailer',
  onEnded,
  onClose,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const [needsUnmute, setNeedsUnmute] = useState(false);
  const [progress, setProgress] = useState(0);

  const exitNativeFullscreen = () => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!video) return;

    if (stage && stage.requestFullscreen && !document.fullscreenElement) {
      stage.requestFullscreen().catch(() => {});
    }

    video.currentTime = 0;
    video.muted = muted;
    setNeedsUnmute(false);

    // O vídeo só começa quando o jornal termina de girar até a tela (como a foto que "acorda").
    const startId = window.setTimeout(() => {
      video.play().catch(() => {
        video.muted = true;
        setNeedsUnmute(true);
        video.play().catch(() => {});
      });
    }, 1600);

    return () => {
      window.clearTimeout(startId);
      exitNativeFullscreen();
    };
  }, [src]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  const handleClose = () => {
    exitNativeFullscreen();
    onClose();
  };

  const handleEnded = () => {
    exitNativeFullscreen();
    onEndedRef.current();
  };

  const today = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div ref={stageRef} className="nt-overlay">
      <div className="nt-stage">
        <div className="nt-spin">
          <div className="nt-paper">
            <header className="nt-masthead">
              <span className="nt-flag">EDIÇÃO EXTRA</span>
              <h1>O CORRESPONDENTE DA FIRMA</h1>
              <span className="nt-flag">{roomCode ? `SALA ${roomCode}` : 'URGENTE'}</span>
            </header>
            <div className="nt-dateline">
              <span>{today}</span>
              <span>★ Jornal oficial dos funcionários ★</span>
              <span>Preço: 1 café</span>
            </div>
            <div className="nt-rule" />

            <h2 className="nt-headline">ASSASSINO À SOLTA NO ESCRITÓRIO!</h2>
            <h3 className="nt-subhead">
              Imagens exclusivas das câmeras da Firma mostram o que aconteceu antes da reunião
            </h3>

            <div className="nt-body">
              <aside className="nt-side">
                <FakeColumn lines={13} seed={1} />
                <div className="nt-box">
                  <strong>ATENÇÃO</strong>
                  <span>Um dos seus colegas não é quem diz ser.</span>
                </div>
                <FakeColumn lines={7} seed={2} />
              </aside>

              <figure className="nt-photo">
                <div className="nt-frame">
                  <video
                    ref={videoRef}
                    src={src}
                    playsInline
                    preload="auto"
                    className="nt-video"
                    onEnded={handleEnded}
                    onTimeUpdate={(e) => {
                      const v = e.currentTarget;
                      if (v.duration > 0) setProgress(v.currentTime / v.duration);
                    }}
                  />
                  <div className="nt-halftone" />
                  <div className="nt-vignette" />
                  <div className="nt-rec">
                    <i /> REC
                  </div>
                </div>
                <div className="nt-bar">
                  <div className="nt-bar-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <figcaption>Foto em movimento: imagens do circuito interno da Firma.</figcaption>
              </figure>

              <aside className="nt-side">
                <FakeColumn lines={9} seed={3} />
                <div className="nt-box invert">
                  <strong>RH INFORMA</strong>
                  <span>Ninguém sai da reunião sem suspeitas.</span>
                </div>
                <FakeColumn lines={11} seed={4} />
              </aside>
            </div>
          </div>
        </div>

        <div className="nt-controls">
          {needsUnmute && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.muted = false;
                  setNeedsUnmute(false);
                  videoRef.current.play().catch(() => {});
                }
              }}
            >
              <Volume2 size={16} /> Ativar Som
            </button>
          )}
          <button type="button" className="btn-primary" onClick={handleClose}>
            <X size={16} /> {closeLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
