import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { FullscreenVideoOverlay } from './FullscreenVideoPlayer';

interface TutorialModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    badge: 'PASSO 1 DE 4 • VISÃO GERAL',
    title: 'A TV é o Telão. O Celular é seu Dossiê Secreto.',
    icon: '📺📱',
    points: [
      'A TV exibe o mapa do escritório, o cronômetro, o Plantão de Notícias, os Álibis, as Cartas e as Fichas dos suspeitos.',
      'Cada jogador escolhe um personagem exclusivo no celular (quando escolhido, ele fica travado para os demais!).',
      'Segredos como seu papel, suas pistas e o chat dos assassinos aparecem apenas no seu celular.',
    ],
  },
  {
    badge: 'PASSO 2 DE 4 • PAPÉIS E VITÓRIA',
    title: 'Quem é quem dentro da Firma?',
    icon: '🕵️🔪🩺',
    points: [
      'Funcionários (maioria): entram nos cômodos, pegam itens, completam minijogos para encher a barra da firma e votam para demitir os culpados.',
      'Detetive (1): pode interrogar 1 pessoa por partida para ver o inventário REAL sem disfarces.',
      'Médico (1): protege 1 pessoa por rodada (sem repetir seguida; só 1x a si mesmo).',
      'Assassinos (1 ou 2): fingem quests, entram em qualquer sala, usam Disjuntor/Crachá Clonado, conversam no Chat Secreto dos Assassinos e eliminam colegas até igualar os vivos.',
    ],
  },
  {
    badge: 'PASSO 3 DE 4 • CICLO DA RODADA',
    title: 'Como funciona cada rodada',
    icon: '⏱️⚖️',
    points: [
      '1. Expediente: escolha um cômodo no mapa, pegue itens e faça seu minijogo. O Médico escolhe quem proteger.',
      '2. Hora Extra (Ataque): o Assassino escolhe um alvo que esteja no mesmo cômodo.',
      '3. Plantão de Notícias: a TV anuncia o ocorrido; quem estava junto recebe pista secreta de testemunha (a menos que o Disjuntor tenha apagado as luzes!).',
      '4. Álibi → 5. Reunião → 6. Votação: declare seu álibi, escreva relatórios nas fichas criminais, jogue cartas e vote para demitir o suspeito!',
    ],
  },
  {
    badge: 'PASSO 4 DE 4 • FICHAS, RELATÓRIOS & TEMPOS',
    title: 'Dicas de Investigação',
    icon: '📋🃏',
    points: [
      'Fichas Criminais & Relatórios: abra a aba "Fichas" no celular para registrar suspeitas, avistamentos e observações na ficha de qualquer colega — tudo aparece no dossiê do caso!',
      'Cartas da Reunião: você começa com 1 carta e ganha outra a cada 2 rodadas (máx. 2 na mão).',
      'Tempos configuráveis: no lobby inicial, o anfitrião (ou a TV) já pode escolher 30s, 60s, 90s, 120s+ para cada fase!',
    ],
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ open, onClose }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [showVideo, setShowVideo] = useState(true);

  useEffect(() => {
    if (open) {
      setShowVideo(true);
      setStepIdx(0);
    }
  }, [open]);

  if (!open) return null;

  if (showVideo) {
    return (
      <FullscreenVideoOverlay
        src="/media/tutorial-video.mp4"
        badge="MANUAL DO INVESTIGADOR • VÍDEO TUTORIAL"
        title="Como Jogar — Reunião da Firma"
        closeLabel="Ver Guia Escrito"
        onEnded={() => setShowVideo(false)}
        onClose={() => setShowVideo(false)}
      />
    );
  }

  const step = STEPS[stepIdx];

  return (
    <div className="modal-backdrop" style={{ zIndex: 90 }}>
      <div className="modal-card cartoon-box dark col-gap" style={{ maxWidth: 540, borderColor: '#ef4444' }}>
        <div className="modal-header">
          <div className="row-gap">
            <BookOpen size={18} color="#ef4444" />
            <strong style={{ fontSize: 16 }}>MANUAL DO INVESTIGADOR</strong>
          </div>
          <div className="row-gap" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setShowVideo(true)}
              style={{ padding: '6px 10px', fontSize: 12 }}
            >
              <Play size={14} /> Vídeo
            </button>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: '6px 10px' }}>
              <X size={16} /> Fechar
            </button>
          </div>
        </div>

        <div className="col-gap" style={{ padding: '4px 2px' }}>
          <div className="row-gap" style={{ justifyContent: 'space-between' }}>
            <span className="pill red">{step.badge}</span>
            <span style={{ fontSize: 24 }}>{step.icon}</span>
          </div>

          <h2 style={{ fontSize: 23, color: '#f4e8d1' }}>{step.title}</h2>

          <div className="col-gap" style={{ marginTop: 4 }}>
            {step.points.map((pt, i) => (
              <div
                key={i}
                className="dossier-card"
                style={{ fontSize: 13.5, fontWeight: 700, color: '#e6d5b8', lineHeight: 1.45 }}
              >
                • {pt}
              </div>
            ))}
          </div>
        </div>

        <div className="row-gap" style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <button
            type="button"
            className="btn-ghost"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft size={16} /> Anterior
          </button>

          <div className="row-gap" style={{ gap: 6 }}>
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setStepIdx(i)}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                  background: i === stepIdx ? '#ef4444' : '#523d3f',
                }}
                aria-label={`Ir para passo ${i + 1}`}
              />
            ))}
          </div>

          {stepIdx < STEPS.length - 1 ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setStepIdx((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              Próximo <ChevronRight size={16} />
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={onClose}>
              Entendi, Bora Jogar ✓
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
