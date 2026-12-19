import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Role, VoteResult } from '@shared/types';
import { ROLE_INFO } from '../data/catalog';
import { AvatarBadge } from './AvatarBadge';

interface FiredOverlayProps {
  result: VoteResult;
  onDone: () => void;
  durationMs?: number;
}

/**
 * Demissão: a ficha do funcionário desce, é carimbada "DEMITIDO", rasga ao meio e
 * (se o modo revela papéis) o crachá vira mostrando quem a pessoa realmente era.
 */
export const FiredOverlay: React.FC<FiredOverlayProps> = ({ result, onDone, durationMs = 7600 }) => {
  const onDoneRef = React.useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const id = window.setTimeout(() => onDoneRef.current(), durationMs);
    return () => window.clearTimeout(id);
  }, [result.round, durationMs]);

  const role: Role | null = result.revealedRole;
  const info = role ? ROLE_INFO[role] : null;
  const verdict =
    role === 'assassin' ? 'ERA UM ASSASSINO!' : role ? `ERA ${info!.title.toUpperCase()}` : 'PAPEL SECRETO';

  const Ficha = (
    <div className="fo-ficha-inner">
      <div className="fo-ficha-head">FIRMA &amp; ASSOCIADOS • FICHA FUNCIONAL</div>
      <AvatarBadge avatar={result.firedPlayerAvatar!} size={190} alive />
      <div className="fo-name">{result.firedPlayerName}</div>
    </div>
  );

  return createPortal(
    <div className="fo-overlay" onClick={onDone} role="presentation" style={{ ['--fo-dur' as string]: `${durationMs}ms` }}>
      <div className="fo-stage">
        <div className="fo-ficha">
          <div className="fo-half fo-left">{Ficha}</div>
          <div className="fo-half fo-right">{Ficha}</div>
          <div className="fo-stamp">DEMITIDO</div>
        </div>

        <div className={`fo-badge ${role === 'assassin' ? 'bad' : ''}`} style={info ? { borderColor: info.color } : undefined}>
          <div className="fo-badge-flip">
            <div className="fo-badge-face fo-badge-back">?</div>
            <div className="fo-badge-face fo-badge-front" style={info ? { color: info.color } : undefined}>
              {verdict}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
