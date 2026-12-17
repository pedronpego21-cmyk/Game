import React from 'react';
import { AVATAR_LIST, AvatarId } from '@shared/types';

interface AvatarBadgeProps {
  avatar: AvatarId;
  size?: number;
  alive?: boolean;
  disconnected?: boolean;
  fillWidth?: boolean;
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatar,
  size = 64,
  alive = true,
  disconnected = false,
  fillWidth = false,
}) => {
  const meta = AVATAR_LIST.find((a) => a.id === avatar) ?? AVATAR_LIST[0];
  const height = Math.round(size * 1.25);
  const radius = fillWidth ? 8 : Math.max(5, Math.round(size * 0.08));

  return (
    <div
      style={{
        width: fillWidth ? '100%' : size,
        height: fillWidth ? 'auto' : height,
        aspectRatio: '4 / 5',
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        opacity: disconnected ? 0.48 : 1,
        filter: alive
          ? 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.78))'
          : 'grayscale(1) brightness(0.58)',
        transition: 'filter 0.25s ease, opacity 0.25s ease',
      }}
      title={`${meta.label} — ${meta.jobTitle}`}
    >
      <img
        src={meta.image}
        alt={meta.label}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: radius,
          objectFit: 'cover',
          display: 'block',
          border: alive ? '2px solid rgba(244, 232, 209, 0.6)' : '2px solid #52525b',
        }}
      />
      {!alive && (
        <span
          style={{
            position: 'absolute',
            inset: 'auto 6% 8% 6%',
            textAlign: 'center',
            background: 'rgba(10, 8, 9, 0.92)',
            color: '#ef4444',
            fontSize: fillWidth ? 15 : Math.max(10, Math.round(size * 0.16)),
            borderRadius: 4,
            padding: '2px 4px',
            border: '1.5px solid #dc2626',
            fontFamily: "'Special Elite', 'Courier Prime', monospace",
            fontWeight: 700,
            letterSpacing: 1,
            transform: 'rotate(-4deg)',
          }}
        >
          AFASTADO
        </span>
      )}
    </div>
  );
};
