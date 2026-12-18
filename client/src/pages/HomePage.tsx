import React, { useEffect, useState } from 'react';
import { BookOpen, FileSearch, Monitor, Smartphone } from 'lucide-react';
import { TutorialModal } from '../components/TutorialModal';
import { AvatarBadge } from '../components/AvatarBadge';
import { AVATAR_LIST } from '@shared/types';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const TUTORIAL_SEEN_KEY = 'rf_tutorial_seen_v1';

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const [roomInput, setRoomInput] = useState('');
  const [showTutorial, setShowTutorial] = useState(false);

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
          <h2>Abrir Quadro da TV</h2>
          <p>Abre a sala com QR Code, configurações de tempo (30s, 60s, 90s+), fichas criminais, planta tática e votação.</p>
          <button type="button" className="btn-primary home-cta" onClick={() => onNavigate('/tv')}>
            <Monitor size={26} /> Criar Sala na TV
          </button>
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

      <TutorialModal open={showTutorial} onClose={handleCloseTutorial} />
    </div>
  );
};
