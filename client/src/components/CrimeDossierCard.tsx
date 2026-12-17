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
}

export const CrimeDossierCard: React.FC<CrimeDossierCardProps> = ({
  player,
  revealedRole = null,
  statusSubtext,
  reports = [],
  onClick,
  compact = false,
  highlight = false,
}) => {
  const avatarMeta = AVATAR_LIST.find((a) => a.id === player.avatar) ?? AVATAR_LIST[0];
  const playerReports = reports.filter((r) => r.targetId === player.id);
  const roleMeta = revealedRole ? ROLE_INFO[revealedRole] : null;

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
      className={`crime-dossier-card ${!player.alive ? 'dead' : ''} ${highlight ? 'highlighted' : ''}`}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      {/* Top dossier classification header */}
      <div className="dossier-header-strip">
        <span className="dossier-code">{avatarMeta.badgeCode}</span>
        {roleMeta ? (
          <span
            className="dossier-stamp"
            style={{
              borderColor: roleMeta.color,
              color: roleMeta.color,
            }}
          >
            {roleMeta.title.toUpperCase()}
          </span>
        ) : !player.alive ? (
          <span className="dossier-stamp dead">AFASTADO</span>
        ) : player.isHost ? (
          <span className="dossier-stamp host">ANFITRIÃO</span>
        ) : (
          <span className="dossier-stamp">ATIVO</span>
        )}
      </div>

      {/* Mugshot + Info */}
      <div className="row-gap" style={{ alignItems: 'center', gap: compact ? 10 : 12 }}>
        <div className="mugshot-frame">
          <AvatarBadge
            avatar={player.avatar}
            size={compact ? 48 : 56}
            alive={player.alive}
            disconnected={!player.connected}
          />
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontWeight: 800,
              fontSize: compact ? 14 : 15,
              color: '#f4e8d1',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {player.name}
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: '#d4c09b',
              fontWeight: 700,
              marginTop: 2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            Função: {avatarMeta.jobTitle}
          </div>
          {statusSubtext && (
            <div style={{ fontSize: 11, color: '#a6957a', fontWeight: 700, marginTop: 3 }}>
              {statusSubtext}
            </div>
          )}
        </div>
      </div>

      {/* Footer tags & report count */}
      {(playerReports.length > 0 || player.isBot || !player.connected || onClick) && (
        <div className="dossier-footer">
          {playerReports.length > 0 ? (
            <span className="dossier-tag red">
              📋 {playerReports.length} relatório{playerReports.length > 1 ? 's' : ''}
            </span>
          ) : onClick ? (
            <span className="dossier-tag">📋 Abrir ficha / relatar</span>
          ) : (
            <span className="dossier-tag">{avatarMeta.label}</span>
          )}
          {player.isBot && <span className="dossier-tag">BOT</span>}
          {!player.connected && <span className="dossier-tag red">OFFLINE</span>}
        </div>
      )}
    </div>
  );
};
