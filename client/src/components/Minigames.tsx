import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RoomId } from '@shared/types';
import { soundFx } from '../audio/soundFx';

interface MinigameProps {
  roomId: RoomId;
  onComplete: () => void;
  onCancel: () => void;
}

function shuffleArr<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const MinigameModal: React.FC<MinigameProps> = ({ roomId, onComplete, onCancel }) => {
  const handleWin = () => {
    soundFx.success();
    onComplete();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card cartoon-box">
        <div className="modal-header">
          <h3>Minijogo do Setor</h3>
          <button className="btn-ghost" onClick={onCancel} type="button">
            Fechar
          </button>
        </div>
        {roomId === 'recepcao' && <SignatureMinigame onWin={handleWin} />}
        {roomId === 'copa' && <CoffeeMinigame onWin={handleWin} />}
        {roomId === 'ti' && <CablesMinigame onWin={handleWin} />}
        {roomId === 'rh' && <FindPaperMinigame onWin={handleWin} />}
        {roomId === 'arquivo' && <SortFoldersMinigame onWin={handleWin} />}
        {roomId === 'almoxarifado' && <MemoryMinigame onWin={handleWin} />}
        {roomId === 'diretoria' && <StampTimingMinigame onWin={handleWin} />}
        {roomId === 'reuniao' && <SortSlidesMinigame onWin={handleWin} />}
        {['casa_principal', 'celeiro', 'estabulos', 'moinho', 'plantacoes', 'pomar', 'poco', 'lago'].includes(roomId) && <FarmTaskMinigame roomId={roomId} onWin={handleWin} />}
      </div>
    </div>
  );
};

/* 1. Recepção: Desenhar a assinatura */
const SignatureMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [inkPoints, setInkPoints] = useState(0);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawing.current = true;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e293b';
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setInkPoints((c) => c + 1);
  };

  const stopDraw = () => {
    drawing.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setInkPoints(0);
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">Desenhe sua assinatura na folha de ponto abaixo:</p>
      <canvas
        ref={canvasRef}
        width={320}
        height={140}
        onPointerDown={startDraw}
        onPointerMove={moveDraw}
        onPointerUp={stopDraw}
        onPointerLeave={stopDraw}
        style={{
          width: '100%',
          height: 140,
          background: '#e6d5b8',
          border: '2px dashed #7f1d1d',
          borderRadius: 10,
          touchAction: 'none',
          cursor: 'crosshair',
        }}
      />
      <div className="row-gap" style={{ marginTop: 12 }}>
        <button className="btn-secondary" onClick={clearCanvas} type="button">
          Limpar
        </button>
        <button
          className="btn-primary"
          disabled={inkPoints < 12}
          onClick={onWin}
          type="button"
          style={{ flex: 1 }}
        >
          {inkPoints < 12 ? 'Assine no quadro...' : 'Bater o Ponto! ✓'}
        </button>
      </div>
    </div>
  );
};

/* 2. Copa: Tocar ingredientes na ordem */
const COFFEE_STEPS = [
  { id: 1, label: '1. Filtro de Papel', emoji: '🧻' },
  { id: 2, label: '2. Pó de Café', emoji: '🫘' },
  { id: 3, label: '3. Água Quente', emoji: '💧' },
  { id: 4, label: '4. Servir na Xícara', emoji: '☕' },
];

const CoffeeMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const options = useMemo(() => shuffleArr(COFFEE_STEPS), []);
  const [nextStep, setNextStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  const handleTap = (id: number) => {
    if (id === nextStep) {
      setErrorMsg('');
      if (nextStep === 4) {
        onWin();
      } else {
        setNextStep(nextStep + 1);
      }
    } else {
      soundFx.buzzer();
      setErrorMsg('Ordem errada! Começando o café de novo.');
      setNextStep(1);
    }
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Toque nos ingredientes na ordem certa ({nextStep - 1}/4):
      </p>
      {errorMsg && <p className="error-inline">{errorMsg}</p>}
      <div className="grid-2">
        {options.map((opt) => {
          const done = opt.id < nextStep;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={done}
              onClick={() => handleTap(opt.id)}
              className={`minigame-tile ${done ? 'done' : ''}`}
            >
              <span style={{ fontSize: 26 }}>{opt.emoji}</span>
              <span>{opt.label.replace(/^\d+\.\s/, '')}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* 3. Sala de TI: Ligar os cabos por cor */
const WIRE_COLORS = [
  { id: 'red', label: 'Vermelho', hex: '#ef4444' },
  { id: 'blue', label: 'Azul', hex: '#3b82f6' },
  { id: 'yellow', label: 'Amarelo', hex: '#eab308' },
  { id: 'green', label: 'Verde', hex: '#22c55e' },
];

const CablesMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const rightSide = useMemo(() => shuffleArr(WIRE_COLORS), []);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [err, setErr] = useState('');

  const handleRightTap = (id: string) => {
    if (!selectedLeft) return;
    if (selectedLeft === id) {
      const updated = [...matched, id];
      setMatched(updated);
      setSelectedLeft(null);
      setErr('');
      if (updated.length === WIRE_COLORS.length) {
        onWin();
      }
    } else {
      soundFx.buzzer();
      setErr('Curto-circuito! Combine a mesma cor.');
      setSelectedLeft(null);
    }
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Toque em um cabo da esquerda e depois na porta da mesma cor ({matched.length}/4):
      </p>
      {err && <p className="error-inline">{err}</p>}
      <div className="grid-2" style={{ gap: 16 }}>
        <div className="col-gap">
          {WIRE_COLORS.map((w) => {
            const isMatched = matched.includes(w.id);
            const isSel = selectedLeft === w.id;
            return (
              <button
                key={w.id}
                type="button"
                disabled={isMatched}
                onClick={() => setSelectedLeft(w.id)}
                className="wire-btn"
                style={{
                  background: w.hex,
                  color: w.id === 'yellow' ? '#1e293b' : '#fff',
                  outline: isSel ? '4px solid #1e293b' : 'none',
                  opacity: isMatched ? 0.45 : 1,
                }}
              >
                {w.label} {isMatched ? '✓' : ''}
              </button>
            );
          })}
        </div>
        <div className="col-gap">
          {rightSide.map((w) => {
            const isMatched = matched.includes(w.id);
            return (
              <button
                key={w.id}
                type="button"
                disabled={isMatched}
                onClick={() => handleRightTap(w.id)}
                className="wire-btn"
                style={{
                  background: w.hex,
                  color: w.id === 'yellow' ? '#1e293b' : '#fff',
                  opacity: isMatched ? 0.45 : 1,
                }}
              >
                Porta {w.label} {isMatched ? '⚡' : ''}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* 4. RH: Achar o papel certo */
const PAPERS = [
  { id: 'ok', title: 'Atestado Médico Oficial #402-B', sub: 'Carimbo CRM válido' },
  { id: 'd1', title: 'Memorando do Leite na Geladeira', sub: 'Não mexer!' },
  { id: 'd2', title: 'Nota Fiscal do Toner Azul', sub: 'R$ 389,00' },
  { id: 'd3', title: 'Lista de Aniversariantes', sub: 'Bolo sexta às 16h' },
  { id: 'd4', title: 'Manual da Impressora Emperrada', sub: 'Edição 2012' },
  { id: 'd5', title: 'Vale-Coxinha Vencido', sub: 'Sem validade' },
];

const FindPaperMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const list = useMemo(() => shuffleArr(PAPERS), []);
  const [wrong, setWrong] = useState('');

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Ache e entregue o <strong>Atestado Médico Oficial #402-B</strong>:
      </p>
      {wrong && <p className="error-inline">{wrong}</p>}
      <div className="col-gap">
        {list.map((p) => (
          <button
            key={p.id}
            type="button"
            className="paper-btn"
            onClick={() => {
              if (p.id === 'ok') {
                onWin();
              } else {
                soundFx.buzzer();
                setWrong(`Esse é "${p.title}"! Procure o atestado.`);
              }
            }}
          >
            <strong>📄 {p.title}</strong>
            <small>{p.sub}</small>
          </button>
        ))}
      </div>
    </div>
  );
};

/* 5. Arquivo: Ordenar por número */
const SortFoldersMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const numbers = useMemo(() => {
    const base = [104, 218, 309, 452, 587];
    return { sorted: base, shuffled: shuffleArr(base) };
  }, []);
  const [nextIdx, setNextIdx] = useState(0);
  const [err, setErr] = useState('');

  const handleTap = (num: number) => {
    if (num === numbers.sorted[nextIdx]) {
      setErr('');
      if (nextIdx + 1 === numbers.sorted.length) {
        onWin();
      } else {
        setNextIdx(nextIdx + 1);
      }
    } else {
      soundFx.buzzer();
      setErr('Ops! Comece pelo menor número e vá subindo.');
      setNextIdx(0);
    }
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Toque nas pastas do menor para o maior número ({nextIdx}/5):
      </p>
      {err && <p className="error-inline">{err}</p>}
      <div className="row-wrap">
        {numbers.shuffled.map((num) => {
          const picked = numbers.sorted.slice(0, nextIdx).includes(num);
          return (
            <button
              key={num}
              type="button"
              disabled={picked}
              onClick={() => handleTap(num)}
              className={`minigame-tile ${picked ? 'done' : ''}`}
              style={{ minWidth: 92 }}
            >
              <span style={{ fontSize: 22 }}>🗂️</span>
              <strong>#{num}</strong>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* 6. Almoxarifado: Jogo da memória */
const MEMORY_ICONS = ['📎', '✂️', '📏', '🖊️'];

const MemoryMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const deck = useMemo(() => shuffleArr([...MEMORY_ICONS, ...MEMORY_ICONS]), []);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matchedIdx, setMatchedIdx] = useState<number[]>([]);

  const handleCardTap = (idx: number) => {
    if (flipped.length >= 2 || flipped.includes(idx) || matchedIdx.includes(idx)) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const [a, b] = nextFlipped;
      if (deck[a] === deck[b]) {
        const nextMatched = [...matchedIdx, a, b];
        setMatchedIdx(nextMatched);
        setFlipped([]);
        if (nextMatched.length === deck.length) {
          setTimeout(onWin, 250);
        }
      } else {
        setTimeout(() => setFlipped([]), 550);
      }
    }
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Encontre os 4 pares de suprimentos ({matchedIdx.length / 2}/4):
      </p>
      <div className="grid-4">
        {deck.map((icon, idx) => {
          const visible = flipped.includes(idx) || matchedIdx.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCardTap(idx)}
              className={`memory-card ${visible ? 'open' : ''}`}
            >
              {visible ? icon : '📦'}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* 7. Diretoria: Tocar no momento certo */
const StampTimingMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const [pos, setPos] = useState(10);
  const [missMsg, setMissMsg] = useState('');
  const dirRef = useRef(1);

  useEffect(() => {
    const id = setInterval(() => {
      setPos((prev) => {
        let next = prev + dirRef.current * 3.4;
        if (next >= 96) {
          next = 96;
          dirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          dirRef.current = 1;
        }
        return next;
      });
    }, 22);
    return () => clearInterval(id);
  }, []);

  const handleStamp = () => {
    if (pos >= 38 && pos <= 62) {
      onWin();
    } else {
      soundFx.buzzer();
      setMissMsg('Passou do ponto! Carimbe dentro da faixa vermelha.');
    }
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Toque em <strong>CARIMBAR</strong> quando o cursor estiver na faixa vermelha!
      </p>
      {missMsg && <p className="error-inline">{missMsg}</p>}
      <div className="timing-track">
        <div className="timing-zone" />
        <div className="timing-cursor" style={{ left: `${pos}%` }} />
      </div>
      <button
        type="button"
        className="btn-primary"
        style={{ width: '100%', marginTop: 16, fontSize: 18, padding: '14px' }}
        onClick={handleStamp}
      >
        🖋️ CARIMBAR CONTRATO!
      </button>
    </div>
  );
};

/* 8. Sala de Reunião: Ordenar os slides */
const SLIDES = [
  { order: 1, title: '1. Capa do Projeto' },
  { order: 2, title: '2. Problema da Firma' },
  { order: 3, title: '3. Gráficos de Lucro' },
  { order: 4, title: '4. Próximos Passos' },
];

const SortSlidesMinigame: React.FC<{ onWin: () => void }> = ({ onWin }) => {
  const list = useMemo(() => shuffleArr(SLIDES), []);
  const [step, setStep] = useState(1);
  const [err, setErr] = useState('');

  const handleTap = (order: number) => {
    if (order === step) {
      setErr('');
      if (step === 4) {
        onWin();
      } else {
        setStep(step + 1);
      }
    } else {
      soundFx.buzzer();
      setErr('Sequência errada! Comece pelo slide 1.');
      setStep(1);
    }
  };

  return (
    <div className="minigame-body">
      <p className="minigame-hint">
        Monte os slides da apresentação na ordem certa ({step - 1}/4):
      </p>
      {err && <p className="error-inline">{err}</p>}
      <div className="col-gap">
        {list.map((s) => {
          const done = s.order < step;
          return (
            <button
              key={s.order}
              type="button"
              disabled={done}
              onClick={() => handleTap(s.order)}
              className={`paper-btn ${done ? 'done' : ''}`}
            >
              <strong>📽️ {s.title.replace(/^\d+\.\s/, '')}</strong>
              <small>{done ? 'Organizado ✓' : 'Toque para posicionar'}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
};


const FARM_TASKS: Record<string, { title: string; instruction: string; steps: string[] }> = {
  casa_principal: { title: 'Preparar a casa', instruction: 'Organize os mantimentos para a equipe da colheita.', steps: ['Separar os mantimentos', 'Guardar as sementes', 'Conferir a lista da colheita'] },
  celeiro: { title: 'Organizar o celeiro', instruction: 'Separe os produtos coletados durante o dia.', steps: ['Recolher os ovos', 'Armazenar o leite', 'Organizar as caixas'] },
  estabulos: { title: 'Cuidar dos animais', instruction: 'Faça a conferência diária dos estábulos.', steps: ['Conferir as baias', 'Verificar os animais', 'Registrar os cuidados'] },
  moinho: { title: 'Reabastecer o moinho', instruction: 'Prepare o moinho para processar os grãos.', steps: ['Conferir as engrenagens', 'Abastecer os grãos', 'Liberar o mecanismo'] },
  plantacoes: { title: 'Cuidar das plantações', instruction: 'Complete a sequência de plantio e irrigação.', steps: ['Preparar os canteiros', 'Plantar as sementes', 'Regar a plantação'] },
  pomar: { title: 'Colher as maçãs', instruction: 'Faça a colheita sem misturar frutas verdes.', steps: ['Escolher as árvores', 'Colher as frutas maduras', 'Guardar as maçãs'] },
  poco: { title: 'Investigar o poço', instruction: 'Verifique se o mecanismo de água está funcionando.', steps: ['Conferir a corda', 'Verificar o balde', 'Registrar o nível da água'] },
  lago: { title: 'Coletar água', instruction: 'Prepare a água para irrigar a propriedade.', steps: ['Posicionar o recipiente', 'Encher até a marca', 'Levar a água para a fazenda'] },
};

const FarmTaskMinigame: React.FC<{ roomId: RoomId; onWin: () => void }> = ({ roomId, onWin }) => {
  const task = FARM_TASKS[roomId];
  const [step, setStep] = useState(0);
  const advance = () => {
    soundFx.cardPlayed();
    if (step >= task.steps.length - 1) onWin();
    else setStep((current) => current + 1);
  };
  return (
    <div className="minigame-body">
      <h4 style={{ margin: '4px 0 8px', fontSize: 20 }}>🌾 {task.title}</h4>
      <p className="minigame-hint">{task.instruction}</p>
      <div className="col-gap">
        {task.steps.map((label, index) => (
          <div key={label} className="paper-btn" style={{ opacity: index < step ? 0.55 : 1 }}>
            <strong>{index < step ? '✓ ' : index === step ? '➜ ' : '○ '}{label}</strong>
            <small>{index < step ? 'Concluído' : index === step ? 'Etapa atual' : 'Aguardando'}</small>
          </div>
        ))}
      </div>
      <button type="button" className="btn-primary" style={{ width: '100%', marginTop: 14 }} onClick={advance}>
        {step === task.steps.length - 1 ? 'Concluir tarefa ✓' : 'Concluir etapa'}
      </button>
    </div>
  );
};
