import React, { useState } from 'react';
import { AVATAR_LIST, AvatarId, ItemId, RoomId } from '@shared/types';
import { ROOMS_CLIENT } from '../data/catalog';

interface OfficeMapSvgProps {
  selectedRoomId?: RoomId | null;
  onSelectRoom?: (roomId: RoomId) => void;
  inventory?: ItemId[];
  isAssassin?: boolean;
  isGhost?: boolean;
  blackoutActive?: boolean;
  highlightRoomId?: RoomId | null;
  roomLabelsExtra?: Partial<Record<RoomId, string>>;
  compact?: boolean;
  maxHeight?: string;
  /** Quem está em cada cômodo (mostra as fotos grandes no mapa). */
  occupants?: Partial<Record<RoomId, { id: string; name: string; avatar: AvatarId; isSelf?: boolean }[]>>;
}

const ROOM_REGIONS: {
  id: RoomId;
  x: number;
  y: number;
  w: number;
  h: number;
  labelY?: number;
}[] = [
  { id: 'almoxarifado', x: 52, y: 45, w: 238, h: 345 },
  { id: 'reuniao', x: 302, y: 45, w: 262, h: 278 },
  { id: 'diretoria', x: 576, y: 45, w: 238, h: 345 },
  { id: 'arquivo', x: 52, y: 418, w: 238, h: 302 },
  { id: 'ti', x: 576, y: 418, w: 238, h: 302 },
  { id: 'rh', x: 52, y: 738, w: 204, h: 295 },
  { id: 'recepcao', x: 312, y: 818, w: 240, h: 215 },
  { id: 'copa', x: 608, y: 748, w: 206, h: 285 },
];

export const OfficeMapSvg: React.FC<OfficeMapSvgProps> = ({
  selectedRoomId,
  onSelectRoom,
  inventory = [],
  isAssassin = false,
  isGhost = false,
  blackoutActive = false,
  highlightRoomId = null,
  roomLabelsExtra,
  compact = false,
  maxHeight,
  occupants,
}) => {
  const [hoveredId, setHoveredId] = useState<RoomId | null>(null);

  return (
    <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
      <svg
        viewBox="0 0 864 1152"
        style={{
          width: '100%',
          maxHeight: maxHeight ?? 'none',
          height: 'auto',
          display: 'block',
          borderRadius: 12,
          background: '#0b090a',
          border: '2px solid #7f1d1d',
          boxShadow: '0 0 26px rgba(220, 38, 38, 0.25)',
        }}
      >
        {/* Illustrated office map image */}
        <image
          href="/map/office-map.png"
          x="0"
          y="0"
          width="864"
          height="1152"
          preserveAspectRatio="xMidYMid meet"
        />

        {/* Blackout overlay */}
        {blackoutActive && (
          <rect
            x="0"
            y="0"
            width="864"
            height="1152"
            fill="rgba(4, 2, 3, 0.76)"
            pointerEvents="none"
          />
        )}

        {/* Clickable Room Overlays */}
        {ROOM_REGIONS.map((box) => {
          const room = ROOMS_CLIENT[box.id];
          const isLocked =
            Boolean(room.lockedBy) &&
            !isAssassin &&
            !isGhost &&
            !inventory.includes(room.lockedBy!);
          const isSelected = selectedRoomId === box.id;
          const isHighlighted = highlightRoomId === box.id;
          const isHovered = hoveredId === box.id && Boolean(onSelectRoom);
          const extra = roomLabelsExtra?.[box.id];

          const badgeW = Math.min(box.w - 6, compact ? 198 : 228);
          const badgeH = compact ? 48 : 54;
          const badgeX = box.x + (box.w - badgeW) / 2;
          const badgeY = box.y + box.h - badgeH - 7;

          return (
            <g
              key={box.id}
              onClick={() => {
                if (onSelectRoom) onSelectRoom(box.id);
              }}
              onMouseEnter={() => setHoveredId(box.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{ cursor: onSelectRoom ? 'pointer' : 'default' }}
            >
              {/* Room highlight fill/stroke */}
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx="10"
                fill={
                  isHighlighted
                    ? 'rgba(220, 38, 38, 0.28)'
                    : isSelected
                    ? 'rgba(220, 38, 38, 0.22)'
                    : isHovered
                    ? 'rgba(230, 213, 184, 0.14)'
                    : isLocked
                    ? 'rgba(6, 5, 6, 0.45)'
                    : 'rgba(0, 0, 0, 0.01)'
                }
                stroke={
                  isHighlighted
                    ? '#ef4444'
                    : isSelected
                    ? '#f4e8d1'
                    : isHovered
                    ? '#e6d5b8'
                    : 'rgba(230, 213, 184, 0.25)'
                }
                strokeWidth={isSelected || isHighlighted ? 5 : isHovered ? 3 : 1.5}
              />

              {/* Fotos de quem está no cômodo */}
              {(() => {
                const list = occupants?.[box.id] ?? [];
                if (list.length === 0) return null;
                const shown = list.slice(0, 6);
                const topPad = isSelected || isHighlighted || extra ? 46 : 10;
                const availH = box.h - topPad - badgeH - 16;
                const availW = box.w - 12;
                // escolhe o maior tamanho de foto (proporção 4:5) que cabe em colunas x linhas
                let best = { w: 40, cols: 1 };
                for (let cols = 1; cols <= 3; cols++) {
                  const rows = Math.ceil(shown.length / cols);
                  const w = Math.min(availW / cols - 6, ((availH / rows) - 20) * 0.8, 120);
                  if (w > best.w) best = { w, cols };
                }
                const pw = best.w;
                const ph = pw * 1.25;
                const cols = Math.min(best.cols, shown.length);
                const rows = Math.ceil(shown.length / cols);
                const cellW = pw + 6;
                const cellH = ph + 20;
                const startY = box.y + topPad + Math.max(0, (availH - rows * cellH) / 2);
                return shown.map((p, i) => {
                  const r = Math.floor(i / cols);
                  const inRow = r === rows - 1 ? shown.length - r * cols : cols;
                  const c = i % cols;
                  const x = box.x + box.w / 2 - (inRow * cellW) / 2 + c * cellW + 3;
                  const y = startY + r * cellH;
                  const meta = AVATAR_LIST.find((a) => a.id === p.avatar) ?? AVATAR_LIST[0];
                  const maxCh = pw < 70 ? 6 : 9;
                  const label = p.name.length > maxCh ? p.name.slice(0, maxCh - 1) + '…' : p.name;
                  return (
                    <g key={p.id} pointerEvents="none">
                      <rect x={x - 3} y={y - 3} width={pw + 6} height={ph + 22} rx="6" fill="rgba(10,8,9,0.82)" stroke={p.isSelf ? '#facc15' : '#f4e8d1'} strokeWidth={p.isSelf ? 3 : 1.5} />
                      <image href={meta.image} x={x} y={y} width={pw} height={ph} preserveAspectRatio="xMidYMid slice" />
                      <text x={x + pw / 2} y={y + ph + 15} textAnchor="middle" fontSize={pw < 70 ? 12 : 14} fontWeight="700" fill="#f4e8d1" fontFamily="'Courier Prime', monospace">
                        {label}
                      </text>
                    </g>
                  );
                });
              })()}

              {/* Room Dossier Label */}
              <rect
                x={badgeX}
                y={badgeY}
                width={badgeW}
                height={badgeH}
                rx="7"
                fill={
                  isHighlighted
                    ? '#991b1b'
                    : isSelected
                    ? '#7f1d1d'
                    : 'rgba(12, 9, 10, 0.88)'
                }
                stroke={isHighlighted || isSelected ? '#f4e8d1' : '#8b1e24'}
                strokeWidth="2"
              />
              <text
                x={box.x + box.w / 2}
                y={badgeY + (compact ? 30 : 34)}
                textAnchor="middle"
                fontSize={compact ? '18' : '21'}
                fontWeight="700"
                fill="#f4e8d1"
                fontFamily="'Special Elite', 'Courier Prime', monospace"
              >
                {room.lockedBy ? (isLocked ? '🔒 ' : '🔓 ') : ''}
                {room.name}
              </text>

              {/* Status ribbon at top of room if selected/highlighted/extra */}
              {(isSelected || isHighlighted || extra) && (
                <g>
                  <rect
                    x={box.x + 10}
                    y={box.y + 10}
                    width={box.w - 20}
                    height={compact ? 28 : 32}
                    rx="6"
                    fill={isHighlighted ? '#dc2626' : '#110d0e'}
                    stroke="#f4e8d1"
                    strokeWidth="2"
                  />
                  <text
                    x={box.x + box.w / 2}
                    y={box.y + (compact ? 29 : 31)}
                    textAnchor="middle"
                    fontSize={compact ? '13.5' : '15.5'}
                    fontWeight="700"
                    fill="#f4e8d1"
                    fontFamily="'Courier Prime', monospace"
                  >
                    {extra ?? (isHighlighted ? '⚠ LOCAL DA OCORRÊNCIA' : '★ VOCÊ ESTÁ AQUI')}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Blackout Alert Banner */}
        {blackoutActive && (
          <g pointerEvents="none">
            <rect
              x="132"
              y="540"
              width="600"
              height="68"
              rx="10"
              fill="rgba(20, 6, 8, 0.94)"
              stroke="#ef4444"
              strokeWidth="3"
            />
            <text
              x="432"
              y="582"
              textAnchor="middle"
              fontSize="26"
              fontWeight="700"
              fill="#fecaca"
              fontFamily="'Special Elite', monospace"
            >
              ⚡ QUEDA DE ENERGIA — SEM TESTEMUNHAS ⚡
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
