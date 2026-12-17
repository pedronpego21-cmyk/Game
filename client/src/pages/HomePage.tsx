import React, { useEffect, useState } from 'react';
import { BookOpen, FileSearch, Monitor, Smartphone } from 'lucide-react';
import { TutorialModal } from '../components/TutorialModal';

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
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div style={{ maxWidth: 840, width: '100%' }} className="col-gap">
        <div className="cartoon-box" style={{ textAlign: 'center', padding: 28 }}>
          <div className="stamp-tag" style={{ marginBottom: 12 }}>
            <FileSearch size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            ARQUIVO CONFIDENCIAL • 6 A 16 AGENTES
          </div>
          <h1 style={{ fontSize: 40, lineHeight: 1.1 }}>REUNIÃO DA FIRMA</h1>
          <p style={{ fontSize: 16, fontWeight: 700, color: '#b8a68a', margin: '10px 0 14px' }}>
            Project Assassin — A TV é o quadro de investigação; o celular é o dossiê secreto de cada jogador.
          </p>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowTutorial(true)}
            style={{ fontSize: 14 }}
          >
            <BookOpen size={16} /> Como Jogar (Tutorial Inicial)
          </button>
        </div>

        <div className="grid-2" style={{ gap: 16 }}>
          <div className="cartoon-box col-gap" style={{ justifyContent: 'space-between' }}>
            <div>
              <div className="pill red" style={{ marginBottom: 10 }}>
                <Monitor size={14} /> PAINEL CENTRAL (TV)
              </div>
              <h2 style={{ fontSize: 24 }}>Abrir Quadro da TV</h2>
              <p style={{ color: '#b8a68a', fontWeight: 700, fontSize: 14 }}>
                Abre a sala com QR Code, configurações de tempo (30s, 60s, 90s+), fichas criminais, planta tática e votação.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', padding: 14, fontSize: 16 }}
              onClick={() => onNavigate('/tv')}
            >
              <Monitor size={18} /> Criar Sala na TV
            </button>
          </div>

          <div className="cartoon-box col-gap" style={{ justifyContent: 'space-between' }}>
            <div>
              <div className="pill" style={{ marginBottom: 10 }}>
                <Smartphone size={14} /> CONTROLE SECRETO (CELULAR)
              </div>
              <h2 style={{ fontSize: 24 }}>Entrar na Investigação</h2>
              <p style={{ color: '#b8a68a', fontWeight: 700, fontSize: 14 }}>
                Digite o código de 4 letras exibido na TV ou escaneie o QR Code com a câmera para escolher sua ficha exclusiva.
              </p>
            </div>
            <form onSubmit={handleJoinPhone} className="col-gap">
              <input
                className="input-field"
                placeholder="CÓDIGO (EX: ABCD)"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                maxLength={6}
                style={{ textTransform: 'uppercase', textAlign: 'center', fontSize: 20, letterSpacing: 4 }}
              />
              <button
                type="submit"
                className="btn-secondary"
                style={{ width: '100%', padding: 14, fontSize: 16 }}
              >
                <Smartphone size={18} /> Entrar no Dossiê
              </button>
            </form>
          </div>
        </div>
      </div>

      <TutorialModal open={showTutorial} onClose={handleCloseTutorial} />
    </div>
  );
};
