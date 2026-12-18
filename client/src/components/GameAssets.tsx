import React from 'react';
import { CardType, ItemId } from '@shared/types';
import { CARDS_CLIENT, ITEMS_CLIENT } from '../data/catalog';

export const ITEM_ICON_PATH: Partial<Record<ItemId, string>> = {
  cracha_mestre: '/items/cracha_mestre.png',
  chave_arquivo: '/items/chave_arquivo.png',
  pendrive: '/items/pendrive.png',
  po_cafe: '/items/po_cafe.png',
  atestado: '/items/atestado.png',
  grampeador_turbinado: '/items/grampeador_turbinado.png',
  disjuntor: '/items/disjuntor.png',
  cracha_clonado: '/items/cracha_clonado.png',
};

export const CARD_ART_PATH: Record<CardType | 'verso', string> = {
  em_branco: '/cards/em_branco.png',
  verificar_item: '/cards/verificar_item.png',
  questionar: '/cards/questionar.png',
  camera_seguranca: '/cards/camera_seguranca.png',
  silencio_estagiario: '/cards/silencio_estagiario.png',
  verso: '/cards/verso.png',
};

export const ItemIcon: React.FC<{ itemId: ItemId; size?: number }> = ({ itemId, size = 44 }) => {
  const def = ITEMS_CLIENT[itemId];
  const iconPath = ITEM_ICON_PATH[itemId];
  const farmGlyphs: Partial<Record<ItemId, string>> = { saco_sementes: '🌱', leite_fresco: '🥛', ovo_dourado: '🥚', maca: '🍎', foice: '🌾', regador: '🚿', ferradura: '🐴' };
  if (!iconPath) return <span role="img" aria-label={def.name} title={def.name} style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: Math.max(7, Math.round(size * 0.2)), background: '#e8d7b5', fontSize: size * 0.62, flexShrink: 0 }}>{farmGlyphs[itemId] ?? '📦'}</span>;
  return (
    <img
      src={iconPath}
      alt={def.name}
      title={def.name}
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(7, Math.round(size * 0.2)),
        objectFit: 'cover',
        flexShrink: 0,
        border: '1.5px solid rgba(230, 213, 184, 0.45)',
        boxShadow: '0 3px 10px rgba(0, 0, 0, 0.6)',
      }}
    />
  );
};

export const CardArtwork: React.FC<{
  type: CardType | 'verso';
  width?: number;
}> = ({ type, width = 92 }) => {
  const height = Math.round((width * 418) / 246);
  const title = type === 'verso' ? null : CARDS_CLIENT[type].name;

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        flexShrink: 0,
        borderRadius: 8,
        overflow: 'hidden',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.65)',
      }}
    >
      <img
        src={CARD_ART_PATH[type]}
        alt={title ?? 'Verso da Carta'}
        style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover' }}
      />
      {title && (
        <div
          style={{
            position: 'absolute',
            left: '14%',
            right: '14%',
            bottom: '10%',
            height: '11%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            color: '#221810',
            fontFamily: "'Special Elite', 'Courier Prime', monospace",
            fontWeight: 700,
            fontSize: Math.max(10, Math.round(width * 0.1)),
            lineHeight: 1.05,
            pointerEvents: 'none',
          }}
        >
          {title}
        </div>
      )}
    </div>
  );
};

export const MeetingTableScene: React.FC<{ title: string; maxHeight?: string }> = ({
  title,
  maxHeight = '56vh',
}) => {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 540,
        margin: '0 auto',
        borderRadius: 12,
        overflow: 'hidden',
        border: '2px solid #7f1d1d',
        boxShadow: '0 0 28px rgba(220, 38, 38, 0.25)',
      }}
    >
      <img
        src="/scenes/meeting-table.png"
        alt={title}
        style={{
          width: '100%',
          maxHeight,
          objectFit: 'contain',
          display: 'block',
          background: '#0b090a',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '3.2%',
          left: '22%',
          right: '22%',
          height: '6%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#2b1b12',
          fontFamily: "'Special Elite', 'Bebas Neue', monospace",
          fontWeight: 700,
          fontSize: 'clamp(13px, 1.8vw, 20px)',
          letterSpacing: 1.5,
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        {title}
      </div>
    </div>
  );
};
