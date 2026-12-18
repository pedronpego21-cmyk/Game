import React from 'react';
import { NightStatHighlight, NightStats } from '@shared/types';
import { AvatarBadge } from './AvatarBadge';

interface NightStatsPanelProps {
  stats: NightStats | null;
  /** Layout grande para o telão */
  tvScale?: boolean;
}

interface StatRow {
  key: string;
  icon: string;
  title: string;
  empty: string;
  entry: NightStatHighlight | null;
}

export const NightStatsPanel: React.FC<NightStatsPanelProps> = ({ stats, tvScale = false }) => {
  if (!stats) return null;

  const rows: StatRow[] = [
    {
      key: 'liar',
      icon: '🎭',
      title: 'Quem mentiu melhor',
      empty: 'Nenhum assassino chegou a ser votado.',
      entry: stats.bestLiar,
    },
    {
      key: 'eye',
      icon: '🎯',
      title: 'Quem mais acertou o assassino',
      empty: 'Ninguém votou em um assassino.',
      entry: stats.sharpestEye,
    },
    {
      key: 'unjust',
      icon: '😤',
      title: 'Mais votado injustamente',
      empty: 'Nenhum inocente ficou na mira.',
      entry: stats.unjustlyVoted,
    },
    {
      key: 'quests',
      icon: '🗂️',
      title: 'Funcionário do mês (quests)',
      empty: 'Ninguém concluiu quests.',
      entry: stats.questMvp,
    },
  ];

  const avatarSize = tvScale ? 84 : 52;

  return (
    <div className="cartoon-box col-gap" style={{ padding: tvScale ? 22 : 14 }}>
      <div className="row-gap" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: tvScale ? 32 : 20 }}>📊 Estatísticas da Noite</h2>
        <span className="pill" style={{ fontSize: tvScale ? 16 : 11 }}>
          {stats.rounds} {stats.rounds === 1 ? 'rodada' : 'rodadas'} • {stats.votingRounds}{' '}
          {stats.votingRounds === 1 ? 'votação' : 'votações'}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: tvScale ? 'repeat(2, minmax(0, 1fr))' : '1fr',
          gap: tvScale ? 16 : 10,
        }}
      >
        {rows.map((row) => (
          <div
            key={row.key}
            className="dossier-card"
            style={{ padding: tvScale ? '16px 18px' : '10px 12px', display: 'flex', gap: 14, alignItems: 'center' }}
          >
            {row.entry ? (
              <AvatarBadge avatar={row.entry.avatar} size={avatarSize} />
            ) : (
              <div style={{ fontSize: tvScale ? 48 : 32, width: avatarSize, textAlign: 'center' }}>{row.icon}</div>
            )}
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: tvScale ? 17 : 11.5,
                  fontWeight: 800,
                  letterSpacing: 0.6,
                  textTransform: 'uppercase',
                  color: '#a6957a',
                }}
              >
                {row.icon} {row.title}
              </div>
              {row.entry ? (
                <>
                  <div style={{ fontSize: tvScale ? 28 : 17, fontWeight: 800, color: '#f4e8d1' }}>{row.entry.name}</div>
                  <div style={{ fontSize: tvScale ? 18 : 12.5, color: '#d4c09b', fontWeight: 700 }}>{row.entry.detail}</div>
                </>
              ) : (
                <div style={{ fontSize: tvScale ? 18 : 12.5, color: '#8a7a62', fontWeight: 700, marginTop: 4 }}>
                  {row.empty}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
