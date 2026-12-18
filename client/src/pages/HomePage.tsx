import React, { useEffect, useState } from 'react';
import { BookOpen, FileSearch, Monitor, Smartphone, Trophy, Clock3, Users } from 'lucide-react';
import { TutorialModal } from '../components/TutorialModal';
import { AvatarBadge } from '../components/AvatarBadge';
import { AVATAR_LIST } from '@shared/types';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const TUTORIAL_SEEN_KEY = 'rf_tutorial_seen_v1';

interface MatchHistoryPlayer {
  id: string; name: string; avatar: string; isBot: boolean;
}
interface MatchHistoryItem {
  id: string; roomCode: string; finishedAt: string; durationSeconds: number;
  host: { id: string; name: string; isBot: boolean } | null;
  winner: 'employees' | 'assassins'; winningPlayers: MatchHistoryPlayer[];
  players: MatchHistoryPlayer[]; playerCount: number; rounds: number;
}

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const [roomInput, setRoomInput] = useState('');
  const [showTutorial, setShowTutorial] = useState(false);
  const [recentMatches, setRecentMatches] = useState<MatchHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      try {
        const response = await fetch('/api/history?limit=8');
        if (!response.ok) throw new Error('Falha ao carregar histórico');
        const data = await response.json();
        if (active) setRecentMatches(Array.isArray(data.matches) ? data.matches : []);
      } catch {
        if (active) setHistoryError(true);
      } finally {
        if (active) setHistoryLoading(false);
      }
    };
    void loadHistory();
    return () => { active = false; };
  }, []);

  const formatMatchDate = (value: string) => new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(value));

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return minutes > 0 ? minutes + 'min ' + remainingSeconds + 's' : remainingSeconds + 's';
  };

  useEffect(() => {
    try {
      if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        setShowTutorial(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleCloseTutorial = () => {
    setShowTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleJoinPhone = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomInput.trim().toUpperCase();
    if (cleaned) {
      onNavigate(`/play/${cleaned}`);
    } else {
      onNavigate('/play');
    }
  };

  return (
    <div className="home-root">
      <div className="home-scan" aria-hidden="true" />

      {/* Lado esquerdo: capa do caso */}
      <section className="home-hero">
        <div className="stamp-tag home-stamp">
          <FileSearch size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
          ARQUIVO CONFIDENCIAL • 6 A 16 AGENTES
        </div>
        <div className="home-kicker">PROJECT ASSASSIN</div>
        <h1 className="home-title">
          REUNIÃO
          <br />
          DA <span>FIRMA</span>
        </h1>
        <p className="home-tagline">
          A TV é o quadro de investigação. O celular é o dossiê secreto de cada jogador. Alguém nesta sala não é quem diz ser.
        </p>

        <div className="home-polaroids" aria-hidden="true">
          {AVATAR_LIST.slice(0, 6).map((a, i) => (
            <div key={a.id} className="home-polaroid" style={{ ['--r' as string]: `${(i % 2 ? 1 : -1) * (2 + i)}deg` }}>
              <AvatarBadge avatar={a.id} size={96} alive />
              <span>{a.badgeCode}</span>
            </div>
          ))}
        </div>

        <div className="home-facts">
          <div><strong>6–16</strong><span>jogadores</span></div>
          <div><strong>4</strong><span>papéis secretos</span></div>
          <div><strong>8</strong><span>minijogos</span></div>
          <div><strong>8</strong><span>cômodos</span></div>
        </div>

        <button type="button" className="btn-ghost home-tutorial" onClick={() => setShowTutorial(true)}>
          <BookOpen size={22} /> Como Jogar (Tutorial Inicial)
        </button>
      </section>

      {/* Lado direito: duas pastas de acesso */}
      <section className="home-panels">
        <div className="home-folder tv">
          <div className="home-folder-tab"><Monitor size={20} /> PAINEL CENTRAL (TV)</div>
          <h2>Escolha seu cenário</h2>
          <p>Escolha um dos dois cenários. Cada sala terá seu próprio mapa, áreas, itens e missões, mantendo as mesmas regras de investigação.</p>
          <div className="col-gap">
            <button type="button" className="btn-primary home-cta" onClick={() => onNavigate('/tv')}>
              <Monitor size={24} /> Reunião da Firma
            </button>
            <button type="button" className="btn-secondary home-cta" onClick={() => onNavigate('/tv/fazenda')}>
              🌾 Fazenda — O Mistério da Colheita
            </button>
          </div>
        </div>

        <div className="home-folder phone">
          <div className="home-folder-tab"><Smartphone size={20} /> CONTROLE SECRETO (CELULAR)</div>
          <h2>Entrar na Investigação</h2>
          <p>Digite o código de 4 letras exibido na TV ou escaneie o QR Code com a câmera para escolher sua ficha exclusiva.</p>
          <form onSubmit={handleJoinPhone} className="col-gap">
            <input
              className="input-field home-code"
              placeholder="CÓDIGO (EX: ABCD)"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              maxLength={6}
            />
            <button type="submit" className="btn-secondary home-cta">
              <Smartphone size={26} /> Entrar no Dossiê
            </button>
          </form>
        </div>
      </section>

      <section className="home-history" aria-labelledby="home-history-title">
        <div className="home-history-heading">
          <div>
            <div className="home-kicker">REGISTRO DE OPERAÇÕES</div>
            <h2 id="home-history-title">ÚLTIMAS PARTIDAS</h2>
            <p>Veja quem participou das últimas reuniões e quem saiu vencedor.</p>
          </div>
          <span className="home-history-count"><Trophy size={18} /> {recentMatches.length} REGISTROS</span>
        </div>
        {historyLoading ? (
          <div className="home-history-empty">CONSULTANDO ARQUIVOS...</div>
        ) : historyError ? (
          <div className="home-history-empty">Não foi possível carregar o histórico agora.</div>
        ) : recentMatches.length === 0 ? (
          <div className="home-history-empty">Nenhuma partida concluída ainda. As partidas aparecerão aqui após o primeiro resultado.</div>
        ) : (
          <div className="home-history-list">
            {recentMatches.map((match) => (
              <article className="home-match-card" key={match.id}>
                <div className="home-match-top">
                  <span className="home-match-code">SALA {match.roomCode}</span>
                  <span className="home-match-date"><Clock3 size={14} /> {formatMatchDate(match.finishedAt)}</span>
                </div>
                <div className="home-match-result">
                  <Trophy size={19} />
                  <strong>{match.winner === 'employees' ? 'FUNCIONÁRIOS VENCERAM' : 'ASSASSINOS VENCERAM'}</strong>
                </div>
                <div className="home-match-meta">
                  <span><Users size={14} /> {match.playerCount} jogadores</span>
                  <span>{match.rounds} rodadas</span>
                  <span>{formatDuration(match.durationSeconds)}</span>
                </div>
                <div className="home-match-host">ANFITRIÃO: <strong>{match.host?.name || 'Não identificado'}</strong></div>
                <div className="home-match-players">
                  {match.players.map((player) => (
                    <div className="home-match-player" key={player.id} title={player.name}>
                      <AvatarBadge avatar={player.avatar as any} size={42} alive />
                      <span>{player.name}</span>
                      {match.winningPlayers.some((winner) => winner.id === player.id) && <Trophy size={13} />}
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <TutorialModal open={showTutorial} onClose={handleCloseTutorial} />
    </div>
  );
};
