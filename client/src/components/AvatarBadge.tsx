import React from 'react';
import { AVATAR_LIST, AvatarId } from '@shared/types';

interface AvatarBadgeProps {
  avatar: AvatarId;
  size?: number;
  alive?: boolean;
  disconnected?: boolean;
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatar,
  size = 48,
  alive = true,
  disconnected = false,
}) => {
  const meta = AVATAR_LIST.find((a) => a.id === avatar) ?? AVATAR_LIST[0];

  return (
    <div
      style={{
        width: size,
        height: size,
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        opacity: disconnected ? 0.45 : 1,
        filter: alive ? 'drop-shadow(0 0 8px rgba(220, 38, 38, 0.55))' : 'grayscale(1) brightness(0.65)',
        transition: 'filter 0.25s ease, opacity 0.25s ease',
      }}
      title={meta.label}
    >
      <img
        src={meta.image}
        alt={meta.label}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          display: 'block',
          border: alive ? '1.5px solid rgba(239, 68, 68, 0.7)' : '1.5px solid #52525b',
        }}
      />
      {!alive && (
        <span
          style={{
            position: 'absolute',
            bottom: -4,
            right: -4,
            background: '#0a090a',
            color: '#e6d7b9',
            fontSize: Math.max(9, Math.round(size * 0.23)),
            borderRadius: 999,
            padding: '1px 5px',
            border: '1.5px solid #dc2626',
            fontFamily: "'Special Elite', 'Courier Prime', monospace",
            letterSpacing: 0.5,
          }}
        >
          ✕
        </span>
      )}
    </div>
  );
};
