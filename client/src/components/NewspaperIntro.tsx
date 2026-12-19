import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { PublicPlayer } from '@shared/types';
import { AvatarBadge } from './AvatarBadge';

interface NewspaperIntroProps {
  roomCode: string;
  players: PublicPlayer[];
  onDone: () => void;
  durationMs?: number;
}

const FakeColumn: React.FC<{ lines: number; seed: number }> = ({ lines, seed }) => (
  <div className="np-col">
    {Array.from({ length: lines }).map((_, i) => (
      <span key={i} className="np-line" style={{ width: `${68 + ((i * 17 + seed * 11) % 32)}%` }} />
    ))}
  </div>
);

/** Abertura estilo jornal: a folha gira até a tela, depois é aberta ao meio. */
export const NewspaperIntro: React.FC<NewspaperIntroProps> = ({
  roomCode,
  players,
  onDone,
  durationMs = 7200,
}) => {
  const onDoneRef = React.useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const id = window.setTimeout(() => onDoneRef.current(), durationMs);
    return () => window.clearTimeout(id);
  }, [durationMs]);

  const suspects = players.slice(0, 8);

  const Front = (
    <>
      <div className="np-masthead">
        <span>EDIÇÃO EXTRA</span>
        <h1>O CORRESPONDENTE DA FIRMA</h1>
        <span>SALA {roomCode}</span>
      </div>
      <div className="np-rule" />
    </>
  );

  return createPortal(
    <div className="np-overlay" onClick={onDone} role="presentation">
      <div className="np-stage">
        <div className="np-spin">
          <div className="np-sheet">
            {/* Metade esquerda (fixa) */}
            <div className="np-half np-left">
              {Front}
              <h2 className="np-headline">ASSASSINO À SOLTA NO ESCRITÓRIO!</h2>
              <FakeColumn lines={9} seed={1} />
              <FakeColumn lines={6} seed={2} />
            </div>
            {/* Metade direita (abre como página) */}
            <div className="np-flip">
              <div className="np-half np-right np-face-front">
                <div className="np-photo">
                  <div className="np-suspects">
                    {suspects.map((p) => (
                      <AvatarBadge key={p.id} avatar={p.avatar} size={64} alive />
                    ))}
                  </div>
                  <div className="np-caption">Os {players.length} funcionários sob suspeita</div>
                </div>
                <h3 className="np-sub">Um deles não é quem diz ser. Ninguém sai da reunião sem suspeitas.</h3>
                <FakeColumn lines={8} seed={3} />
                <FakeColumn lines={5} seed={4} />
              </div>
              <div className="np-half np-right np-face-back">
                {Front}
                <h2 className="np-headline">EXTRA! EXTRA!</h2>
                <FakeColumn lines={7} seed={5} />
              </div>
            </div>
          </div>
        </div>
        <div className="np-skip">toque para pular</div>
      </div>
    </div>,
    document.body
  );
};
