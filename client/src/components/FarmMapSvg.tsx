import React from 'react';
import { RoomId } from '@shared/types';
import { ROOMS_CLIENT } from '../data/catalog';

interface Props {
  selectedRoomId?: RoomId | null;
  onSelectRoom?: (roomId: RoomId) => void;
  highlightRoomId?: RoomId | null;
  compact?: boolean;
  maxHeight?: string;
  blackoutActive?: boolean;
}

const AREAS: { id: RoomId; x: number; y: number; w: number; h: number; item: string }[] = [
  { id: 'casa_principal', x: 40, y: 42, w: 250, h: 190, item: 'Sementes' },
  { id: 'celeiro', x: 330, y: 42, w: 245, h: 190, item: 'Ovo dourado • Leite' },
  { id: 'estabulos', x: 615, y: 42, w: 245, h: 190, item: 'Ferradura • Leite' },
  { id: 'moinho', x: 40, y: 275, w: 250, h: 190, item: 'Sementes' },
  { id: 'plantacoes', x: 330, y: 275, w: 245, h: 190, item: 'Regador • Foice' },
  { id: 'pomar', x: 615, y: 275, w: 245, h: 190, item: 'Maçã' },
  { id: 'poco', x: 190, y: 510, w: 250, h: 190, item: 'Regador' },
  { id: 'lago', x: 475, y: 510, w: 250, h: 190, item: 'Água • Regador' },
];

export const FarmMapSvg: React.FC<Props> = ({ selectedRoomId, onSelectRoom, highlightRoomId, compact = false, maxHeight, blackoutActive = false }) => (
  <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
    <svg viewBox="0 0 900 740" role="img" aria-label="Mapa interativo da fazenda" style={{ width: '100%', height: 'auto', maxHeight: maxHeight ?? 'none', borderRadius: 14, background: '#b9c88b', border: '3px solid #5d7546', display: 'block' }}>
      <defs><pattern id="farm-grass" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#a9bf7b"/><circle cx="5" cy="8" r="1.5" fill="#8ca765"/><circle cx="21" cy="19" r="1.5" fill="#8ca765"/></pattern></defs>
      <rect width="900" height="740" fill="url(#farm-grass)" />
      <path d="M0 490 Q180 450 330 490 T650 490 T900 470 L900 740 L0 740Z" fill="#6fa8b2" opacity=".8"/>
      <path d="M0 245 H900 M300 0 V740 M600 0 V500" stroke="#d9c69a" strokeWidth="24" strokeLinecap="round" fill="none" opacity=".9"/>
      {AREAS.map((area) => {
        const room = ROOMS_CLIENT[area.id];
        const selected = selectedRoomId === area.id;
        const highlighted = highlightRoomId === area.id;
        return <g key={area.id} onClick={() => onSelectRoom?.(area.id)} style={{ cursor: onSelectRoom ? 'pointer' : 'default' }}>
          <rect x={area.x} y={area.y} width={area.w} height={area.h} rx="18" fill={selected ? '#f5d78c' : '#e8d7b5'} stroke={highlighted ? '#b91c1c' : selected ? '#7c3f18' : '#806544'} strokeWidth={selected || highlighted ? 7 : 4}/>
          <rect x={area.x+12} y={area.y+12} width={area.w-24} height={area.h-24} rx="12" fill={room.color} opacity=".42"/>
          <text x={area.x+area.w/2} y={area.y+area.h/2-8} textAnchor="middle" fontSize={compact ? 17 : 21} fontWeight="800" fill="#302719">{room.name}</text>
          <text x={area.x+area.w/2} y={area.y+area.h/2+23} textAnchor="middle" fontSize={compact ? 12 : 15} fontWeight="700" fill="#493b29">📦 {area.item}</text>
          {highlighted && <text x={area.x+area.w/2} y={area.y+34} textAnchor="middle" fontSize="14" fontWeight="900" fill="#991b1b">LOCAL DA OCORRÊNCIA</text>}
        </g>;
      })}
      {blackoutActive && <rect width="900" height="740" fill="#111" opacity=".68" pointerEvents="none"/>}
    </svg>
  </div>
);
