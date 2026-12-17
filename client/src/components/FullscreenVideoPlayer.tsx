import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Volume2, X } from 'lucide-react';

interface FullscreenVideoOverlayProps {
  src: string;
  badge: string;
  title: string;
  muted?: boolean;
  controls?: boolean;
  autoCloseMs?: number;
  closeLabel?: string;
  onEnded: () => void;
  onClose: () => void;
}

export const FullscreenVideoOverlay: React.FC<FullscreenVideoOverlayProps> = ({
  src,
  badge,
  title,
  muted = false,
  controls = true,
  autoCloseMs,
  closeLabel = 'Fechar',
  onEnded,
  onClose,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;

  const [needsUnmute, setNeedsUnmute] = useState(false);
  const [isNativeFs, setIsNativeFs] = useState(false);

  const exitNativeFullscreen = () => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFs(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!video) return;

    // Try native browser fullscreen automatically (falls back seamlessly to 100vw x 100vh stage if blocked)
    if (stage && stage.requestFullscreen && !document.fullscreenElement) {
      stage.requestFullscreen().catch(() => {});
    }

    video.currentTime = 0;
    video.muted = muted;
    setNeedsUnmute(false);
    video.play().catch(() => {
      video.muted = true;
      setNeedsUnmute(true);
      video.play().catch(() => {});
    });

    const fallback = autoCloseMs
      ? setTimeout(() => {
          exitNativeFullscreen();
          onEndedRef.current();
        }, autoCloseMs)
      : null;

    return () => {
      if (fallback) clearTimeout(fallback);
      exitNativeFullscreen();
    };
  }, [src, autoCloseMs]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  const handleClose = () => {
    exitNativeFullscreen();
    onClose();
  };

  const handleEnded = () => {
    exitNativeFullscreen();
    onEnded();
  };

  return (
    <div
      ref={stageRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 120,
        background: '#000',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Floating HUD top bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 5,
          padding: '14px 20px',
          background: 'linear-gradient(180deg, rgba(5,4,5,0.92) 0%, rgba(5,4,5,0) 100%)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          pointerEvents: 'none',
        }}
      >
        <div style={{ pointerEvents: 'auto' }}>
          <span className="pill red" style={{ fontSize: 14, padding: '5px 12px' }}>{badge}</span>
          <h2 style={{ fontSize: 26, marginTop: 6, textShadow: '0 2px 8px #000' }}>{title}</h2>
        </div>

        <div className="row-gap" style={{ pointerEvents: 'auto' }}>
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
          {!isNativeFs && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => stageRef.current?.requestFullscreen?.().catch(() => {})}
              title="Expandir tela cheia do navegador"
            >
              <Maximize2 size={16} />
            </button>
          )}
          <button type="button" className="btn-primary" onClick={handleClose}>
            <X size={16} /> {closeLabel}
          </button>
        </div>
      </div>

      {/* Fullscreen Video Element */}
      <video
        ref={videoRef}
        src={src}
        playsInline
        controls={controls}
        onEnded={handleEnded}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
          background: '#000',
        }}
      />
    </div>
  );
};
