import React from 'react';
import { AVATAR_LIST, CaseReport, CaseReportTag, PublicPlayer, Role } from '@shared/types';
import { ROLE_INFO } from '../data/catalog';
import { AvatarBadge } from './AvatarBadge';

export const REPORT_TAG_META: Record<
  CaseReportTag,
  { label: string; color: string; bg: string; icon: string }
> = {
  suspeito: { label: 'Suspeito', color: '#fecaca', bg: 'rgba(220, 38, 38, 0.28)', icon: '🔴' },
  avistado: { label: 'Avistado', color: '#fde68a', bg: 'rgba(217, 119, 6, 0.26)', icon: '🟡' },
  confiavel: { label: 'Confiável', color: '#bbf7d0', bg: 'rgba(22, 163, 74, 0.22)', icon: '🟢' },
  observacao: { label: 'Observação', color: '#e6d5b8', bg: 'rgba(230, 213, 184, 0.14)', icon: '📝' },
};

interface CrimeDossierCardProps {
  player: PublicPlayer;
  revealedRole?: Role | null;
  statusSubtext?: string;
  reports?: CaseReport[];
  onClick?: () => void;
  compact?: boolean;
  highlight?: boolean;
  tvScale?: boolean;
}

export const CrimeDossierCard: React.FC<CrimeDossierCardProps> = ({
  player,
  revealedRole = null,
  statusSubtext,
  reports = [],
  onClick,
  compact = false,
  highlight = false,
  tvScale = false,
}) => {
  const avatarMeta = AVATAR_LIST.find((a) => a.id === player.avatar) ?? AVATAR_LIST[0];
  const playerReports = reports.filter((r) => r.targetId === player.id);
  const roleMeta = revealedRole ? ROLE_INFO[revealedRole] : null;

  const photoSize = tvScale ? (compact ? 104 : 120) : compact ? 62 : 76;
  const ink = tvScale;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`crime-dossier-card ${tvScale ? 'paper' : ''} ${!player.alive ? 'dead' : ''} ${highlight ? 'highlighted' : ''}`}
      style={{
        cursor: onClick ? 'pointer' : 'default',
        padding: tvScale ? 20 : 12,
      }}
    >
      {/* Top dossier classification header */}
      <div className="dossier-header-strip">
        <span className="dossier-code" style={{ fontSize: tvScale ? 17 : 12 }}>
          {avatarMeta.badgeCode}
        </span>
        {roleMeta ? (
          <span
            className="dossier-stamp"
            style={{
              borderColor: roleMeta.color,
              color: roleMeta.color,
              background: ink ? '#1b1413' : undefined,
              fontSize: tvScale ? 16 : 11,
            }}
          >
            {roleMeta.title.toUpperCase()}
          </span>
        ) : !player.alive ? (
          <span className="dossier-stamp dead" style={{ fontSize: tvScale ? 16 : 11 }}>
            AFASTADO
          </span>
        ) : player.isHost ? (
          <span className="dossier-stamp host" style={{ fontSize: tvScale ? 16 : 11 }}>
            ANFITRIÃO
          </span>
        ) : (
          <span className="dossier-stamp" style={{ fontSize: tvScale ? 16 : 11 }}>
            ATIVO
          </span>
        )}
      </div>

      {/* Mugshot + Info */}
      <div className="row-gap" style={{ alignItems: 'center', gap: tvScale ? 16 : 12 }}>
        <div className="mugshot-frame">
          <AvatarBadge
            avatar={player.avatar}
            size={photoSize}
            alive={player.alive}
            disconnected={!player.connected}
          />
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontWeight: 800,
              fontSize: tvScale ? 29 : compact ? 16 : 18,
              color: ink ? '#1f1710' : '#f4e8d1',
              lineHeight: 1.15,
              wordBreak: 'break-word',
            }}
          >
            {player.name}
          </div>
          <div
            style={{
              fontSize: tvScale ? 21 : 13,
              color: ink ? '#4a3a28' : '#e6d5b8',
              fontWeight: 700,
              marginTop: 4,
              lineHeight: 1.25,
            }}
          >
            {avatarMeta.jobTitle}
          </div>
          {statusSubtext && (
            <div
              style={{
                fontSize: tvScale ? 20 : 12.5,
                color: statusSubtext.includes('✓') ? (ink ? '#166534' : '#bbf7d0') : ink ? '#991b1b' : '#fca5a5',
                fontWeight: 800,
                marginTop: 6,
              }}
            >
              {statusSubtext}
            </div>
          )}
        </div>
      </div>

      {/* Footer tags & report count */}
      {(playerReports.length > 0 || player.isBot || !player.connected || onClick) && (
        <div className="dossier-footer">
          {playerReports.length > 0 ? (
            <span className="dossier-tag red" style={{ fontSize: tvScale ? 17 : 11.5 }}>
              📋 {playerReports.length} relatório{playerReports.length > 1 ? 's' : ''}
            </span>
          ) : onClick ? (
            <span className="dossier-tag" style={{ fontSize: tvScale ? 17 : 11.5 }}>
              📋 Abrir ficha / relatar
            </span>
          ) : (
            <span className="dossier-tag" style={{ fontSize: tvScale ? 17 : 11.5 }}>
              {avatarMeta.label}
            </span>
          )}
          {player.isBot && (
            <span className="dossier-tag" style={{ fontSize: tvScale ? 16 : 11 }}>
              BOT
            </span>
          )}
          {!player.connected && (
            <span className="dossier-tag red" style={{ fontSize: tvScale ? 16 : 11 }}>
              OFFLINE
            </span>
          )}
        </div>
      )}
    </div>
  );
};
