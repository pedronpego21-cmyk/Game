import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PublicCardEvent } from '@shared/types';
import { CARDS_CLIENT, ROOMS_CLIENT } from '../data/catalog';
import { CardArtwork } from './GameAssets';

interface CardPlayOverlayProps {
  event: PublicCardEvent;
  onDone: () => void;
  durationMs?: number;
}

function describe(ev: PublicCardEvent): { text: string; tone?: 'danger' | 'info' } {
  switch (ev.type) {
    case 'em_branco':
      return { text: `Para ${ev.targetPlayerName ?? '?'}: “${ev.questionText ?? ''}”` };
    case 'verificar_item':
      return { text: `Verificou sigilosamente o inventário de ${ev.targetPlayerName ?? '?'}.` };
    case 'questionar':
      return { text: `${ev.targetPlayerName ?? '?'} deve responder onde estava e com quem (30s)!` };
    case 'camera_seguranca':
      return {
        text: `Câmera de ${ev.targetRoomId ? ROOMS_CLIENT[ev.targetRoomId].name : '?'}: ${ev.cameraCount ?? 0} pessoa(s) passaram lá nesta rodada!`,
        tone: 'info',
      };
    case 'silencio_estagiario':
      return { text: `${ev.targetPlayerName ?? '?'} foi silenciado(a) por 30 segundos!`, tone: 'danger' };
    default:
      return { text: '' };
  }
}

/** Animação de carta jogada: entra voando, vira (verso → frente), pulsa e sai. */
export const CardPlayOverlay: React.FC<CardPlayOverlayProps> = ({ event, onDone, durationMs = 5200 }) => {
  const [h, setH] = useState(() => window.innerHeight);

  const onDoneRef = React.useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const id = window.setTimeout(() => onDoneRef.current(), durationMs);
    return () => window.clearTimeout(id);
  }, [event.id, durationMs]);

  useEffect(() => {
    const onResize = () => setH(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const cardW = Math.round(h * 0.4 * (246 / 418) * 1.55); // ~ 62% da altura da tela
  const cardH = Math.round((cardW * 418) / 246);
  // verificar_item é sigiloso: mantém o verso virado para a mesa
  const faceType = event.type === 'verificar_item' ? 'verso' : event.type;
  const info = describe(event);

  return createPortal(
    <div className="cp-overlay" onClick={onDone} role="presentation" style={{ ['--cp-dur' as string]: `${durationMs}ms` }}>
      <div className="cp-stage">
        <div className="cp-actor">
          <span>{event.actorName}</span> jogou
        </div>
        <div className="cp-fly" style={{ width: cardW, height: cardH }}>
          <div className="cp-flip">
            <div className="cp-face cp-back">
              <CardArtwork type="verso" width={cardW} />
            </div>
            <div className="cp-face cp-front">
              <CardArtwork type={faceType} width={cardW} />
              <div className="cp-shine" />
            </div>
          </div>
        </div>
        <div className="cp-name">{CARDS_CLIENT[event.type].name}</div>
        <div className={`cp-info ${info.tone ?? ''}`}>{info.text}</div>
      </div>
    </div>,
    document.body
  );
};
