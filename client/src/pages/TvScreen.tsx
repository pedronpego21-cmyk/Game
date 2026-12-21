import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Settings, Volume2, VolumeX, Zap, ShieldCheck, Search, Trophy, AlertTriangle, BookOpen, FileText, Play } from 'lucide-react';
import { isSingleRoomMode, PublicCardEvent, TvGameState, VoteResult } from '@shared/types';
import { emitAck, getSocket } from '../socket';
import { CARDS_CLIENT, ROLE_INFO, ROOMS_CLIENT } from '../data/catalog';
import { AvatarBadge } from '../components/AvatarBadge';
import { CrimeDossierCard, REPORT_TAG_META } from '../components/CrimeDossierCard';
import { CardArtwork, MeetingTableScene } from '../components/GameAssets';
import { OfficeMapSvg } from '../components/OfficeMapSvg';
import { TimeRulesEditor } from '../components/TimeRulesEditor';
import { TutorialModal } from '../components/TutorialModal';
import { Clipboard } from '../components/Clipboard';
import { NewspaperIntro } from '../components/NewspaperIntro';
import { NewspaperTrailer } from '../components/NewspaperTrailer';
import { CardPlayOverlay } from '../components/CardPlayOverlay';
import { FiredOverlay } from '../components/FiredOverlay';
import { NightAwards } from '../components/NightAwards';
import { SettingsPanel } from '../components/SettingsPanel';
import { ambientMusic } from '../audio/ambientMusic';
import {
  EventClipOverlay,
  GameEventClipKey,
  pickRandomKillClip,
} from '../components/EventClipPlayer';
import { soundFx } from '../audio/soundFx';

interface TvScreenProps {
  initialRoomCode?: string;
  onNavigate: (path: string) => void;
}

function useCountdown(endsAt: number | null, serverNow: number): number {
  const [offset] = useState(() => serverNow - Date.now());
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    const update = () => {
      if (!endsAt) {
        setSecondsLeft(0);
        return;
      }
      const nowServer = Date.now() + offset;
      setSecondsLeft(Math.max(0, Math.ceil((endsAt - nowServer) / 1000)));
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [endsAt, offset]);

  return secondsLeft;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Ajusta a escala da interface para caber INTEIRA na tela da TV (sem rolagem).
 * Escolhe a maior escala em que o conteúdo ainda cabe na altura da janela.
 */
export function useFitToScreen(ref: React.RefObject<HTMLDivElement | null>) {
  const zRef = useRef(1);

  const fit = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const MAX = Math.min(2.4, Math.max(1, vw / 1300));
    const MIN = 0.4;
    const apply = (z: number) => {
      el.style.setProperty('--tvz', String(z));
      el.style.width = `${vw / z}px`;
      el.style.transform = `scale(${z})`;
      return el.offsetHeight * z;
    };
    const fits = (z: number) => apply(z) <= vh - 2;
    let z = Math.min(MAX, Math.max(MIN, zRef.current));
    if (fits(z)) {
      while (z < MAX && fits(Math.min(MAX, z + 0.04))) z = Math.min(MAX, z + 0.04);
    } else {
      while (z > MIN && !fits(z)) z -= 0.04;
    }
    z = Math.max(MIN, z);
    apply(z);
    zRef.current = z;
  }, [ref]);

  useLayoutEffect(() => {
    fit();
  });

  useEffect(() => {
    window.addEventListener('resize', fit);
    const id = window.setInterval(fit, 1500); // pega imagens/fontes carregando
    return () => {
      window.removeEventListener('resize', fit);
      window.clearInterval(id);
    };
  }, [fit]);
}

export const TvScreen: React.FC<TvScreenProps> = ({ initialRoomCode, onNavigate }) => {
  const shellRef = useRef<HTMLDivElement>(null);
  useFitToScreen(shellRef);
  const [showNewspaper, setShowNewspaper] = useState(false);
  const [firedResult, setFiredResult] = useState<VoteResult | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [cardQueue, setCardQueue] = useState<PublicCardEvent[]>([]);
  const firstStateRef = useRef(true);
  const [tvState, setTvState] = useState<TvGameState | null>(null);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [activeClip, setActiveClip] = useState<GameEventClipKey | null>(null);

  const prevPhaseRef = useRef<string>('');
  const prevCountRef = useRef<number>(0);
  const prevCardCountRef = useRef<number>(0);
  const prevBlackoutRef = useRef<boolean>(false);
  const prevVoteResultRoundRef = useRef<number | null>(null);
  const prevInterrogationRoundRef = useRef<number | null>(null);
  const lastKillClipRef = useRef<GameEventClipKey | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const onTvState = (state: TvGameState) => {
      setTvState(state);

      if (prevCountRef.current > 0 && state.players.length > prevCountRef.current) {
        soundFx.join();
      }
      prevCountRef.current = state.players.length;

      const phaseChanged = Boolean(prevPhaseRef.current && prevPhaseRef.current !== state.phase);
      // Jornal abre DEPOIS do trailer: trailer → jornal → papéis (ou lobby → jornal se não houver trailer)
      if ((prevPhaseRef.current === 'trailer' || prevPhaseRef.current === 'lobby') && state.phase === 'roles') {
        setShowNewspaper(true);
      }
      if (phaseChanged) {
        if (state.phase === 'plantao') {
          if (state.plantao?.victimId && !state.plantao.savedByDoctor) {
            soundFx.plantaoBad();
            const chosenKill = pickRandomKillClip(lastKillClipRef.current);
            lastKillClipRef.current = chosenKill;
            setActiveClip(chosenKill);
          } else if (state.plantao?.savedByDoctor) {
            soundFx.plantaoGood();
            setActiveClip('saved');
          } else {
            soundFx.plantaoGood();
            setActiveClip(state.plantao?.blackoutUsed ? 'blackout' : 'witness');
          }
        } else if (state.phase === 'ataque') {
          soundFx.phaseStart();
          setActiveClip('blackout');
        } else if (state.phase === 'alibi') {
          soundFx.phaseStart();
          setActiveClip('witness');
        } else if (state.phase === 'reuniao') {
          soundFx.phaseStart();
          setActiveClip('meeting_alarm');
        } else if (state.phase === 'fim') {
          soundFx.victory();
          if (state.winner) {
            setActiveClip(state.winner === 'employees' ? 'win_employees' : 'win_assassins');
          }
        } else {
          soundFx.phaseStart();
        }
      }
      prevPhaseRef.current = state.phase;

      // Disjuntor triggered mid-round
      if (state.blackoutActive && !prevBlackoutRef.current && state.phase === 'expediente') {
        soundFx.blackout();
        setActiveClip('blackout');
      }
      prevBlackoutRef.current = state.blackoutActive;

      // Detective interrogation triggered
      if (
        state.interrogationAnnouncedRound !== null &&
        state.interrogationAnnouncedRound !== prevInterrogationRoundRef.current
      ) {
        soundFx.cardPlayed();
        setActiveClip('interrogation');
      }
      prevInterrogationRoundRef.current = state.interrogationAnnouncedRound;

      // Vote result revealed
      if (
        state.phase === 'votacao' &&
        state.voteResult &&
        state.voteResult.round !== prevVoteResultRoundRef.current
      ) {
        prevVoteResultRoundRef.current = state.voteResult.round;
        if (state.voteResult.wasTieOrSkip) {
          soundFx.buzzer();
          setActiveClip('tie_skip');
        } else {
          soundFx.plantaoBad();
          setFiredResult(state.voteResult);
        }
      }
      if (state.phase === 'lobby') {
        prevVoteResultRoundRef.current = null;
        prevInterrogationRoundRef.current = null;
        setActiveClip(null);
      }

      if (state.cardEvents.length > prevCardCountRef.current) {
        const fresh = state.cardEvents.slice(prevCardCountRef.current);
        const last = fresh[fresh.length - 1];
        if (last?.type === 'silencio_estagiario') {
          soundFx.buzzer();
        } else {
          soundFx.cardPlayed();
        }
        // Não reexibe cartas antigas ao conectar/reconectar; só as jogadas ao vivo
        if (!firstStateRef.current) {
          setCardQueue((q) => [...q, ...fresh]);
        }
      }
      prevCardCountRef.current = state.cardEvents.length;
      firstStateRef.current = false;
    };

    socket.on('tv:state', onTvState);

    // Assina a sala (e reassina a CADA reconexão: o servidor esquece o socket antigo)
    let knownRoom = initialRoomCode;
    const subscribe = () => {
      emitAck<{ ok: boolean; roomCode?: string; error?: string }>('tv:subscribe', {
        roomCode: knownRoom,
      }).then((res) => {
        if (!res.ok) {
          setError(res.error || 'Não foi possível abrir a sala na TV.');
        } else if (res.roomCode) {
          knownRoom = res.roomCode;
          if (res.roomCode !== initialRoomCode) {
            window.history.replaceState(null, '', `/tv/${res.roomCode}`);
          }
        }
      });
    };
    const onConnect = () => subscribe();
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.connected) socket.connect();
    };
    socket.on('connect', onConnect);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    if (socket.connected) subscribe();

    return () => {
      socket.off('tv:state', onTvState);
      socket.off('connect', onConnect);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [initialRoomCode]);

  const secondsLeft = useCountdown(tvState?.phaseEndsAt ?? null, tvState?.serverNow ?? Date.now());
  const challengeLeft = useCountdown(
    tvState?.activeChallengeTimer?.endsAt ?? null,
    tvState?.serverNow ?? Date.now()
  );

  // ---- Trilha ambiente: toca durante a partida e fica mais tensa quando o tempo acaba ----
  const musicPhase = tvState?.phase ?? null;
  useEffect(() => {
    const shouldPlay = musicPhase !== null && musicPhase !== 'trailer' && musicPhase !== 'fim';
    if (shouldPlay) ambientMusic.start();
    else ambientMusic.stop();
  }, [musicPhase]);
  useEffect(() => () => ambientMusic.stop(), []);
  useEffect(() => {
    const wake = () => ambientMusic.resume();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);
  useEffect(() => {
    const dur = tvState?.phaseDurationSeconds ?? 0;
    if (!tvState?.phaseEndsAt || dur <= 0) {
      ambientMusic.setTension(musicPhase === 'votacao' ? 0.5 : 0.15);
      return;
    }
    const base = musicPhase === 'ataque' || musicPhase === 'votacao' ? 0.25 : 0;
    const elapsed = Math.min(1, Math.max(0, 1 - secondsLeft / dur));
    ambientMusic.setTension(Math.min(1, base + elapsed * elapsed * (1 - base)));
  }, [secondsLeft, tvState?.phaseDurationSeconds, tvState?.phaseEndsAt, musicPhase]);

  const toggleMute = () => {
    soundFx.muted = !muted;
    ambientMusic.setMuted(!muted);
    setMuted(!muted);
  };

  if (error) {
    return (
      <div className="tv-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="cartoon-box col-gap" style={{ maxWidth: 520, textAlign: 'center', padding: 28 }}>
          <h2 style={{ fontSize: 32 }}>Ops!</h2>
          <p style={{ fontSize: 20 }}>{error}</p>
          <button type="button" className="btn-primary" onClick={() => onNavigate('/tv')}>
            Criar Nova Sala
          </button>
        </div>
      </div>
    );
  }

  if (!tvState) {
    return (
      <div className="tv-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="cartoon-box" style={{ fontSize: 22, padding: 28 }}>Conectando ao escritório...</div>
      </div>
    );
  }

  const questPct =
    tvState.questGoal > 0 ? Math.min(100, Math.round((tvState.questProgress / tvState.questGoal) * 100)) : 0;

  const phaseLabel: Record<TvGameState['phase'], string> = {
    lobby: 'Recepção — Entrada de Jogadores',
    trailer: 'Transmissão Confidencial — Abertura',
    roles: 'Distribuição de Papéis Secretos',
    expediente: `Rodada ${tvState.round} • Expediente`,
    ataque: `Rodada ${tvState.round} • Hora Extra`,
    plantao: `Rodada ${tvState.round} • Plantão de Notícias`,
    alibi: `Rodada ${tvState.round} • Declaração de Álibis`,
    reuniao: `Rodada ${tvState.round} • Reunião Geral`,
    votacao: `Rodada ${tvState.round} • Votação do RH`,
    fim: 'Fim de Expediente!',
  };

  return (
    <>
    <div className={`tv-viewport ${tvState.blackoutActive && tvState.phase === 'expediente' ? 'blackout' : ''}`}>
    <div
      ref={shellRef}
      className={`tv-shell ${tvState.blackoutActive && tvState.phase === 'expediente' ? 'blackout' : ''}`}
    >
      {/* Top Bar */}
      <div className="tv-topbar">
        <div className="row-gap">
          <div className="cartoon-box" style={{ padding: '12px 20px' }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#a6957a', letterSpacing: 1 }}>ARQUIVO DA SALA</div>
            <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: 4, fontFamily: 'Fredoka', lineHeight: 1.05 }}>
              {tvState.roomCode}
            </div>
          </div>
          <div>
            <h1 style={{ fontSize: 40, lineHeight: 1.1 }}>{phaseLabel[tvState.phase]}</h1>
            <div className="row-wrap" style={{ marginTop: 8 }}>
              <span className="pill green" style={{ fontSize: 17, padding: '6px 14px' }}>
                Vivos: {tvState.players.filter((p) => p.alive).length}
              </span>
              <span className="pill" style={{ fontSize: 17, padding: '6px 14px' }}>
                Fantasmas: {tvState.players.filter((p) => !p.alive).length}
              </span>
              {tvState.blackoutActive && (
                <span className="pill red" style={{ fontSize: 17, padding: '6px 14px' }}>
                  <Zap size={18} /> Luzes Apagadas (Sem Testemunhas!)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="row-gap">
          {tvState.phaseEndsAt && (
            <div className={`timer-badge ${secondsLeft <= 10 ? 'urgent' : ''}`}>
              ⏱ {formatTime(secondsLeft)}
            </div>
          )}
          <button type="button" className="btn-ghost" onClick={() => setShowTutorial(true)}>
            <BookOpen size={20} /> Tutorial
          </button>
          <button type="button" className="btn-ghost" onClick={() => setShowSettings(true)} title="Ajustes (música, efeitos, acessibilidade)">
            <Settings size={22} />
          </button>
          <button type="button" className="btn-ghost" onClick={toggleMute} title="Som da TV">
            {muted ? <VolumeX size={24} /> : <Volume2 size={24} />}
          </button>
        </div>
      </div>

      {/* Company Quest Bar during match */}
      {tvState.phase !== 'lobby' && tvState.phase !== 'fim' && !isSingleRoomMode(tvState.rules.mode) && (
        <div className="cartoon-box" style={{ padding: '16px 22px' }}>
          <div className="row-gap" style={{ justifyContent: 'space-between', marginBottom: 10, fontSize: 22 }}>
            <strong>📊 Barra de Quests da Firma (Progresso Coletivo)</strong>
            <strong style={{ color: '#f4e8d1' }}>
              {tvState.questProgress}/{tvState.questGoal} ({questPct}%)
            </strong>
          </div>
          <div className="quest-bar-outer">
            <div className="quest-bar-inner" style={{ width: `${questPct}%` }} />
          </div>
        </div>
      )}

      {tvState.hauntedRooms.length > 0 && tvState.phase !== 'lobby' && tvState.phase !== 'fim' && (
        <div className="haunt-banner">
          👻 Os fantasmas assombraram: {tvState.hauntedRooms.map((r) => ROOMS_CLIENT[r].name).join(', ')}
        </div>
      )}

      {/* PHASE: LOBBY */}
      {tvState.phase === 'lobby' && (
        <div className="tv-lobby-grid">
          <div className="cartoon-box col-gap" style={{ alignItems: 'center', textAlign: 'center', padding: 20 }}>
            <h2 style={{ fontSize: 30 }}>Entre pelo Celular</h2>
            <p style={{ margin: 0, color: '#d4c09b', fontWeight: 700, fontSize: 19 }}>
              Escaneie o QR Code no mesmo Wi-Fi:
            </p>
            <div
              style={{
                background: '#f4e8d1',
                padding: 16,
                borderRadius: 12,
                border: '2px solid #dc2626',
              }}
            >
              <QRCodeSVG value={tvState.joinUrl} size={230} bgColor="#f4e8d1" fgColor="#0b090a" />
            </div>
            <div className="pill blue" style={{ fontSize: 16, wordBreak: 'break-all', padding: '6px 12px' }}>
              {tvState.joinUrl}
            </div>
            <div style={{ fontSize: 16, color: '#b8a68a', fontWeight: 700 }}>
              6 a 16 jogadores • O primeiro a entrar é o Anfitrião
            </div>
            <a
              href={`/play/${tvState.roomCode}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ textDecoration: 'none', width: '100%', fontSize: 16 }}
            >
              Abrir Controle em Nova Aba (Teste)
            </a>
          </div>

          <div className="col-gap">
            <Clipboard
              title={`Fichas Criminais na Sala (${tvState.players.length}/16)`}
              subtitle={`Revelar papel ao demitir: ${tvState.rules.revealRoleOnVote ? 'Sim' : 'Não (Difícil)'}`}
              stamp="CONFIDENCIAL"
            >
              {tvState.players.length === 0 ? (
                <div className="clipboard-empty">
                  Aguardando o primeiro agente escanear o QR Code e escolher sua ficha exclusiva...
                </div>
              ) : (
                <div className="player-grid-tv">
                  {tvState.players.map((p) => (
                    <CrimeDossierCard key={p.id} player={p} tvScale />
                  ))}
                </div>
              )}
            </Clipboard>

            <div className="cartoon-box col-gap" style={{ padding: 20 }}>
              <h3 style={{ fontSize: 24 }}>⚙️ Configurar Tempos e Regras Iniciais</h3>
              <div className="row-wrap" style={{ gap: 14, alignItems: 'center' }}>
                <strong style={{ fontSize: 20 }}>Modo de jogo:</strong>
                <button
                  type="button"
                  className={tvState.rules.mode === 'classico' ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => emitAck('tv:updateRules', { mode: 'classico' })}
                >
                  🏢 Clássico (cômodos e quests)
                </button>
                <button
                  type="button"
                  className={tvState.rules.mode === 'sala_unica' ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => emitAck('tv:updateRules', { mode: 'sala_unica' })}
                >
                  🔪 Sala Única (sem quests)
                </button>
                <button
                  type="button"
                  className={tvState.rules.mode === 'misterio' ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => emitAck('tv:updateRules', { mode: 'misterio' })}
                >
                  🕵️ Mistério (segredos e pistas)
                </button>
              </div>
              <div className="row-wrap" style={{ gap: 20 }}>
                <label className="row-gap">
                  <input
                    type="checkbox"
                    checked={tvState.rules.revealRoleOnVote}
                    onChange={(e) => emitAck('tv:updateRules', { revealRoleOnVote: e.target.checked })}
                    style={{ width: 24, height: 24 }}
                  />
                  <span style={{ fontWeight: 700, fontSize: 18 }}>Revelar papel ao demitir</span>
                </label>
                <label className="row-gap">
                  <input
                    type="checkbox"
                    checked={tvState.rules.playIntroTrailer}
                    onChange={(e) => emitAck('tv:updateRules', { playIntroTrailer: e.target.checked })}
                    style={{ width: 24, height: 24 }}
                  />
                  <span style={{ fontWeight: 700, fontSize: 18 }}>Exibir trailer de abertura</span>
                </label>
              </div>
              <TimeRulesEditor
                tvScale
                rules={tvState.rules}
                onUpdate={(partial) => emitAck('tv:updateRules', partial)}
              />
            </div>
          </div>
        </div>
      )}

      {/* PHASE: ROLES */}
      {tvState.phase === 'roles' && (
        <div className="cartoon-box" style={{ textAlign: 'center', padding: 56 }}>
          <div style={{ fontSize: 72 }}>📱👀</div>
          <h2 style={{ fontSize: 48, marginTop: 12 }}>OLHEM SEUS CELULARES!</h2>
          <p style={{ fontSize: 24, fontWeight: 700, color: '#d4c09b' }}>
            Cada pessoa está vendo seu papel secreto e instruções. Não deixe ninguém espiar sua tela!
          </p>
        </div>
      )}

      {/* PHASE: EXPEDIENTE */}
      {tvState.phase === 'expediente' && isSingleRoomMode(tvState.rules.mode) && (
        <div className="tv-map-grid">
          <div className="cartoon-box dark col-gap" style={{ textAlign: 'center', padding: 24 }}>
            <img
              src="/scenes/meeting-table.png"
              alt="Escritório"
              style={{ width: '100%', maxHeight: 'calc(55vh / var(--tvz, 1))', objectFit: 'cover', borderRadius: 12 }}
            />
            <h2 style={{ fontSize: 40 }}>🏢 Todos no Escritório</h2>
            <p style={{ fontSize: 24, color: '#cbd5e1', fontWeight: 700, margin: 0 }}>
              Conversem, desconfiem… e usem suas cartas. O assassino pode atacar a qualquer momento!
            </p>
          </div>
          <Clipboard title="Fichas dos Agentes" subtitle="Todos na mesma sala" stamp="EM CAMPO">
            <div className="player-grid-tv">
              {tvState.players.map((p) => (
                <CrimeDossierCard
                  key={p.id}
                  player={p}
                  compact
                  tvScale
                  reports={tvState.reports}
                  statusSubtext={!p.alive ? '👻 Fantasma' : p.readyForPhase ? '✓ Pronto' : '👀 Observando'}
                />
              ))}
            </div>
          </Clipboard>
        </div>
      )}

      {tvState.phase === 'expediente' && !isSingleRoomMode(tvState.rules.mode) && (
        <div className="tv-map-grid">
          <OfficeMapSvg blackoutActive={tvState.blackoutActive} maxHeight="calc(70vh / var(--tvz, 1))" />
          <div className="col-gap">
            <Clipboard title="Fichas dos Agentes" subtitle="Localizações em segredo" stamp="EM CAMPO">
              <div className="player-grid-tv">
                {tvState.players.map((p) => (
                  <CrimeDossierCard
                    key={p.id}
                    player={p}
                    compact
                    tvScale
                    reports={tvState.reports}
                    statusSubtext={!p.alive ? '👻 Fantasma' : p.readyForPhase ? '✓ Pronto' : '💼 Em campo'}
                  />
                ))}
              </div>
            </Clipboard>
            {tvState.reports.length > 0 && (
              <div className="cartoon-box col-gap">
                <h2 style={{ fontSize: 26 }}><FileText size={24} /> Últimos Relatórios Registrados</h2>
                <div className="col-gap" style={{ maxHeight: 270, overflowY: 'auto' }}>
                  {tvState.reports.slice(0, 5).map((r) => {
                    const tagMeta = REPORT_TAG_META[r.tag];
                    return (
                      <div key={r.id} className="dossier-card" style={{ padding: '12px 16px' }}>
                        <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                          <strong style={{ fontSize: 19 }}>
                            {tagMeta.icon} Sobre {r.targetName}
                          </strong>
                          <span className="pill" style={{ fontSize: 15, padding: '3px 10px' }}>
                            por {r.authorName} (R{r.round})
                          </span>
                        </div>
                        <div style={{ fontSize: 18.5, color: '#f4e8d1', marginTop: 6 }}>{r.text}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE: ATAQUE */}
      {tvState.phase === 'ataque' && (
        <div className="cartoon-box dark" style={{ textAlign: 'center', padding: 56 }}>
          <div style={{ fontSize: 68 }}>🌙🔦</div>
          <h2 style={{ fontSize: 44, marginTop: 12 }}>Luzes baixas no escritório...</h2>
          <p style={{ fontSize: 24, color: '#cbd5e1', fontWeight: 700 }}>
            Fiquem de olhos fechados ou olhem apenas seus celulares enquanto o turno se encerra.
          </p>
        </div>
      )}

      {/* PHASE: PLANTÃO */}
      {tvState.phase === 'plantao' && tvState.plantao && (
        <div className={tvState.plantao.roomId ? 'tv-map-grid' : 'col-gap'}>
          {tvState.plantao.roomId && (
            <OfficeMapSvg highlightRoomId={tvState.plantao.roomId} maxHeight="calc(66vh / var(--tvz, 1))" />
          )}
          <div className={`news-banner ${tvState.plantao.savedByDoctor || !tvState.plantao.victimId ? 'good' : ''}`}>
            <div className="row-gap" style={{ marginBottom: 12 }}>
              <span
                className="pill"
                style={{
                  background: '#e6d5b8',
                  color: '#120c0d',
                  borderColor: '#f4e8d1',
                  fontSize: 16,
                  padding: '6px 14px',
                }}
              >
                📺 PLANTÃO DE NOTÍCIAS DA FIRMA
              </span>
              {tvState.plantao.blackoutUsed && (
                <span className="pill dark" style={{ fontSize: 16, padding: '6px 14px' }}>
                  ⚡ Queda de energia registrada
                </span>
              )}
            </div>
            <div className="row-gap" style={{ gap: 24 }}>
              {tvState.plantao.victimAvatar && (
                <AvatarBadge
                  avatar={tvState.plantao.victimAvatar}
                  size={124}
                  alive={tvState.plantao.savedByDoctor}
                />
              )}
              <div>
                <h2 style={{ fontSize: 42, lineHeight: 1.1 }}>{tvState.plantao.headline}</h2>
                <p style={{ fontSize: 25, margin: '12px 0 0', opacity: 0.95, fontWeight: 700 }}>
                  {tvState.plantao.subheadline}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE: ALIBI */}
      {tvState.phase === 'alibi' && (
        <Clipboard
          title="📝 Preencham seus Álibis no Celular"
          subtitle="Marquem onde estavam e o que faziam — verdade ou mentira!"
          stamp="DECLARAÇÃO"
        >
          <div className="player-grid-tv">
            {tvState.players
              .filter((p) => p.alive)
              .map((p) => (
                <CrimeDossierCard
                  key={p.id}
                  player={p}
                  compact
                  tvScale
                  reports={tvState.reports}
                  statusSubtext={p.hasSubmittedAlibi ? '✓ Álibi enviado' : '✍ Escrevendo...'}
                />
              ))}
          </div>
        </Clipboard>
      )}

      {tvState.phase === 'expediente' && isSingleRoomMode(tvState.rules.mode) && tvState.activeChallengeTimer && challengeLeft > 0 && (
        <div
          className="cartoon-box"
          style={{
            background: tvState.activeChallengeTimer.kind === 'silencio' ? '#2c0b0e' : '#241c13',
            borderColor: tvState.activeChallengeTimer.kind === 'silencio' ? '#ef4444' : '#e6d5b8',
            textAlign: 'center',
          }}
        >
          <h2 style={{ fontSize: 34 }}>
            {tvState.activeChallengeTimer.kind === 'silencio' ? '🔇' : '🎤'}{' '}
            {tvState.activeChallengeTimer.targetName}: {tvState.activeChallengeTimer.label} — {challengeLeft}s
          </h2>
        </div>
      )}

      {/* PHASE: REUNIÃO */}
      {tvState.phase === 'reuniao' && (
        <div className="col-gap">
          {tvState.activeChallengeTimer && challengeLeft > 0 && (
            <div
              className="cartoon-box"
              style={{
                background:
                  tvState.activeChallengeTimer.kind === 'silencio' ? '#2c0b0e' : '#241c13',
                borderColor:
                  tvState.activeChallengeTimer.kind === 'silencio' ? '#ef4444' : '#e6d5b8',
                textAlign: 'center',
              }}
            >
              <h2 style={{ fontSize: 34 }}>
                {tvState.activeChallengeTimer.kind === 'silencio' ? '🔇' : '🎤'}{' '}
                {tvState.activeChallengeTimer.targetName}: {tvState.activeChallengeTimer.label} —{' '}
                {challengeLeft}s
              </h2>
            </div>
          )}

          {tvState.interrogationAnnouncedRound === tvState.round && (
            <div className="cartoon-box" style={{ background: '#191311', borderColor: '#e6d5b8' }}>
              <div className="row-gap">
                <Search size={28} />
                <strong style={{ fontSize: 21 }}>
                  O Detetive realizou um Interrogatório sigiloso nesta rodada! (Resultado apenas no celular do Detetive)
                </strong>
              </div>
            </div>
          )}

          <div className="tv-map-grid">
            <MeetingTableScene title="REUNIÃO DA FIRMA" maxHeight="calc(66vh / var(--tvz, 1))" />
            <div className="col-gap">
              {/* Quadro de Álibis */}
              <div className="cartoon-box col-gap">
                <h2 style={{ fontSize: 28 }}>📋 Quadro de Álibis</h2>
                <div className="col-gap">
                  {tvState.alibis.map((a) => (
                    <div
                      key={a.playerId}
                      className="row-gap"
                      style={{
                        background: '#171213',
                        border: '1.5px solid #5a3c3f',
                        borderRadius: 10,
                        padding: '12px 16px',
                        gap: 16,
                      }}
                    >
                      <AvatarBadge avatar={a.avatar} size={64} />
                      <div>
                        <div style={{ fontSize: 21, fontWeight: 800 }}>
                          {a.playerName}{' '}
                          <span className="pill blue" style={{ fontSize: 15.5, padding: '4px 10px' }}>
                            {ROOMS_CLIENT[a.roomId].name}
                          </span>
                        </div>
                        <div style={{ fontSize: 19.5, color: '#e6d5b8', fontWeight: 700, marginTop: 4 }}>
                          “{a.actionText}”
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cartas Usadas e Controle */}
              <div className="cartoon-box col-gap">
                <div className="row-gap" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: 28 }}>🃏 Cartas na Mesa</h2>
                  <span className="pill" style={{ fontSize: 16.5, padding: '6px 14px' }}>
                    Encerrar reunião:{' '}
                    {tvState.players.filter((p) => p.alive && p.wantsEndMeeting).length}/
                    {Math.floor(tvState.players.filter((p) => p.alive).length / 2) + 1} votos
                  </span>
                </div>

                {tvState.cardEvents.length === 0 ? (
                  <p style={{ color: '#d4c09b', fontWeight: 700, fontSize: 19 }}>
                    Nenhuma carta jogada ainda. Debatam em voz alta!
                  </p>
                ) : (
                  <div className="col-gap">
                    {tvState.cardEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="row-gap"
                        style={{
                          background: '#191311',
                          border: '1.5px solid #73634b',
                          borderRadius: 10,
                          padding: 14,
                          alignItems: 'center',
                          gap: 16,
                        }}
                      >
                        <CardArtwork
                          type={ev.type === 'verificar_item' ? 'verso' : ev.type}
                          width={92}
                        />
                        <div style={{ flex: 1, fontSize: 19 }}>
                          <strong style={{ fontSize: 20.5 }}>
                            {ev.actorName} jogou {CARDS_CLIENT[ev.type].name}
                          </strong>
                          {ev.type === 'em_branco' && (
                            <p style={{ margin: '6px 0 0', fontWeight: 700 }}>
                              Para <strong>{ev.targetPlayerName}</strong>: “{ev.questionText}”
                            </p>
                          )}
                          {ev.type === 'verificar_item' && (
                            <p style={{ margin: '6px 0 0', fontWeight: 700, color: '#d4c09b' }}>
                              Verificou sigilosamente o inventário de <strong>{ev.targetPlayerName}</strong>.
                            </p>
                          )}
                          {ev.type === 'questionar' && (
                            <p style={{ margin: '6px 0 0', fontWeight: 700 }}>
                              <strong>{ev.targetPlayerName}</strong> deve responder onde estava e com quem (30s).
                            </p>
                          )}
                          {ev.type === 'camera_seguranca' && ev.targetRoomId && (
                            <p style={{ margin: '6px 0 0', fontWeight: 800, color: '#e6d5b8' }}>
                              📹 Câmera de {ROOMS_CLIENT[ev.targetRoomId].name}:{' '}
                              {ev.cameraCount} pessoa(s) passaram lá nesta rodada!
                            </p>
                          )}
                          {ev.type === 'silencio_estagiario' && (
                            <p style={{ margin: '6px 0 0', fontWeight: 800, color: '#ef4444' }}>
                              🔇 {ev.targetPlayerName} foi silenciado(a) por 30 segundos!
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Relatórios Investigativos do Caso */}
              <div className="cartoon-box col-gap">
                <h2 style={{ fontSize: 28 }}>📂 Relatórios das Fichas ({tvState.reports.length})</h2>
                {tvState.reports.length === 0 ? (
                  <p style={{ color: '#d4c09b', fontWeight: 700, fontSize: 18.5, margin: 0 }}>
                    Nenhum relatório registrado ainda. Os agentes podem relatar pistas pela aba Fichas no celular.
                  </p>
                ) : (
                  <div className="col-gap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                    {tvState.reports.map((r) => {
                      const tagMeta = REPORT_TAG_META[r.tag];
                      return (
                        <div key={r.id} className="dossier-card" style={{ padding: '12px 16px' }}>
                          <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                            <strong style={{ fontSize: 19 }}>
                              {tagMeta.icon} {tagMeta.label} • {r.targetName}
                            </strong>
                            <span className="pill" style={{ fontSize: 15, padding: '3px 10px' }}>
                              por {r.authorName} • R{r.round}
                            </span>
                          </div>
                          <div style={{ fontSize: 19, color: '#f4e8d1', marginTop: 6 }}>
                            {r.text}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE: VOTAÇÃO */}
      {tvState.phase === 'votacao' && (
        <div className="tv-map-grid">
          <MeetingTableScene title="VOTAÇÃO DO RH" maxHeight="calc(66vh / var(--tvz, 1))" />
          <div className="cartoon-box col-gap">
            {!tvState.voteResult ? (
              <Clipboard title="🗳️ Votação Aberta nos Celulares" subtitle="Cada ficha é um suspeito" stamp="URNA ABERTA">
                <div className="player-grid-tv">
                  {tvState.players
                    .filter((p) => p.alive)
                    .map((p) => (
                      <CrimeDossierCard
                        key={p.id}
                        player={p}
                        compact
                        tvScale
                        reports={tvState.reports}
                        statusSubtext={p.hasVoted ? '✓ Voto registrado' : '🗳️ Decidindo...'}
                      />
                    ))}
                </div>
              </Clipboard>
            ) : (
              <div className="col-gap">
                <div
                  className={`news-banner ${tvState.voteResult.wasTieOrSkip ? 'good' : ''}`}
                  style={{ padding: 24 }}
                >
                  <div className="row-gap" style={{ gap: 20 }}>
                    {tvState.voteResult.firedPlayerAvatar && (
                      <AvatarBadge avatar={tvState.voteResult.firedPlayerAvatar} size={112} alive={false} />
                    )}
                    <div>
                      <h2 style={{ fontSize: 38, lineHeight: 1.1 }}>{tvState.voteResult.headline}</h2>
                      {tvState.voteResult.firedPlayerId && (
                        <p style={{ margin: '8px 0 0', fontSize: 24, fontWeight: 800 }}>
                          {tvState.voteResult.revealedRole
                            ? `Cargo revelado: ${ROLE_INFO[tvState.voteResult.revealedRole].title}`
                            : 'Modo Difícil: cargo mantido em sigilo!'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                <h3 style={{ fontSize: 26 }}>Votos Revelados:</h3>
                <div className="player-grid-tv">
                  {tvState.voteResult.votes.map((v) => (
                    <div key={v.voterId} className="player-card-tv">
                      <div>
                        <strong style={{ fontSize: 20 }}>{v.voterName}</strong>
                        <div style={{ fontSize: 18, color: '#e6d5b8', fontWeight: 700, marginTop: 4 }}>
                          votou em → <span style={{ color: '#ef4444' }}>{v.targetName}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE: FIM */}
      {tvState.phase === 'fim' && (
        <div className="col-gap">
          <div
            className={`news-banner ${tvState.winner === 'employees' ? 'good' : ''}`}
            style={{ textAlign: 'center', padding: 28 }}
          >
            <h2 className="fim-stamp" style={{ fontSize: 44 }}>
              {tvState.winner === 'employees'
                ? '🏆 OS FUNCIONÁRIOS VENCERAM!'
                : '🔪 OS ASSASSINOS DOMINARAM A FIRMA!'}
            </h2>
            <p style={{ fontSize: 24, fontWeight: 700, margin: '10px 0 18px' }}>{tvState.winReason}</p>
            {tvState.winner && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  setActiveClip(tvState.winner === 'employees' ? 'win_employees' : 'win_assassins')
                }
              >
                <Play size={20} /> Reassistir Cena da Vitória (Tela Cheia)
              </button>
            )}
          </div>

          {tvState.nightAwards.length > 0 && (
            <Clipboard title="Prêmios da Noite" subtitle="Os destaques da partida" stamp="HALL DA FAMA">
              <NightAwards awards={tvState.nightAwards} large />
            </Clipboard>
          )}

          <Clipboard title="Fichas Criminais Reveladas" subtitle="Caso encerrado" stamp="ARQUIVADO">
            <div className="player-grid-tv">
              {tvState.players.map((p) => (
                <CrimeDossierCard
                  key={p.id}
                  player={p}
                  tvScale
                  revealedRole={tvState.revealedRoles?.[p.id] ?? null}
                  reports={tvState.reports}
                />
              ))}
            </div>
          </Clipboard>
        </div>
      )}

      {/* Footer legend */}
      {tvState.phase === 'lobby' && (
        <div className="row-wrap" style={{ justifyContent: 'center', opacity: 0.9, fontSize: 16, fontWeight: 700 }}>
          <span><ShieldCheck size={18} style={{ verticalAlign: 'middle' }} /> Segredos protegidos no servidor</span>
          <span>•</span>
          <span><AlertTriangle size={18} style={{ verticalAlign: 'middle' }} /> 6–8 jogadores: 1 Assassino | 9–12: 2 | 13–16: 3</span>
        </div>
      )}

    </div>
    </div>

      {tvState.phase === 'trailer' && (
        <NewspaperTrailer
          src="/media/intro-trailer.mp4"
          roomCode={tvState.roomCode}
          muted={muted}
          closeLabel="Pular Trailer"
          onEnded={() => emitAck('tv:trailerEnded')}
          onClose={() => emitAck('tv:skipTrailer')}
        />
      )}

      {tvState.phase === 'fim' && !activeClip && (
        <div className={`confetti ${tvState.winner === 'assassins' ? 'ash' : ''}`} aria-hidden="true">
          {Array.from({ length: 46 }).map((_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                background: ['#f4e8d1', '#dc2626', '#e6d5b8', '#fbbf24', '#60a5fa'][i % 5],
                animationDuration: `${4 + (i % 7)}s`,
                animationDelay: `${(i % 9) * 0.45}s`,
                ['--dx' as string]: `${((i % 5) - 2) * 6}vw`,
                ['--rot' as string]: `${(i % 2 ? 1 : -1) * (360 + i * 20)}deg`,
              }}
            />
          ))}
        </div>
      )}

      {firedResult && !activeClip && !showNewspaper && (
        <FiredOverlay result={firedResult} onDone={() => setFiredResult(null)} />
      )}

      <SettingsPanel open={showSettings} onClose={() => setShowSettings(false)} showMusic />

      {!activeClip && !showNewspaper && !firedResult && cardQueue.length > 0 && (
        <CardPlayOverlay
          key={cardQueue[0].id}
          event={cardQueue[0]}
          onDone={() => setCardQueue((q) => q.slice(1))}
        />
      )}

      {activeClip && (
        <EventClipOverlay
          clipKey={activeClip}
          tvMuted={muted}
          onDone={() => setActiveClip(null)}
        />
      )}

      {showNewspaper && (
        <NewspaperIntro
          roomCode={tvState.roomCode}
          players={tvState.players}
          onDone={() => setShowNewspaper(false)}
        />
      )}

      <TutorialModal open={showTutorial} onClose={() => setShowTutorial(false)} />
    </>
  );
};
