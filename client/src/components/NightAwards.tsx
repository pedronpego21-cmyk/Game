import React from 'react';
import { NightAward } from '@shared/types';
import { AvatarBadge } from './AvatarBadge';

/** Prêmios da noite: "quem mentiu melhor", "faro afiado" etc. */
export const NightAwards: React.FC<{ awards: NightAward[]; large?: boolean }> = ({ awards, large = false }) => {
  if (awards.length === 0) return null;
  return (
    <div className={`awards-grid ${large ? 'large' : ''}`}>
      {awards.map((a, i) => (
        <div key={a.id} className="award-card" style={{ animationDelay: `${0.15 * i}s` }}>
          <div className="award-emoji" aria-hidden="true">{a.emoji}</div>
          <AvatarBadge avatar={a.avatar} size={large ? 84 : 56} alive />
          <div className="award-text">
            <div className="award-title">{a.title}</div>
            <div className="award-name">{a.playerName}</div>
            <div className="award-detail">{a.detail}</div>
          </div>
        </div>
      ))}
    </div>
  );
};
