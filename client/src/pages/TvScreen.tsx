import React, { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Volume2, VolumeX, Zap, ShieldCheck, Search, Trophy, AlertTriangle } from 'lucide-react';
import { TvGameState } from '@shared/types';
import { emitAck, getSocket } from '../socket';
import { CARDS_CLIENT, ROLE_INFO, ROOMS_CLIENT } from '../data/catalog';
import { AvatarBadge } from '../components/AvatarBadge';
import { CardArtwork, MeetingTableScene } from '../components/GameAssets';
import { OfficeMapSvg } from '../components/OfficeMapSvg';
import {
  EventClipOverlay,
  GameEventClipKey,
  InlineEventClip,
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

export const TvScreen: React.FC<TvScreenProps> = ({ initialRoomCode, onNavigate }) => {
  const [tvState, setTvState] = useState<TvGameState | null>(null);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [activeClip, setActiveClip] = useState<GameEventClipKey | null>(null);

  const prevPhaseRef = useRef<string>('');
  const prevCountRef = useRef<number>(0);
  const prevCardCountRef = useRef<number>(0);
  const prevBlackoutRef = useRef<boolean>(false);
  const prevVoteResultRoundRef = useRef<number | null>(null);
  const prevInterrogationRoundRef = useRef<number | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const onTvState = (state: TvGameState) => {
      setTvState(state);

      if (prevCountRef.current > 0 && state.players.length > prevCountRef.current) {
        soundFx.join();
      }
      prevCountRef.current = state.players.length;

      const phaseChanged = Boolean(prevPhaseRef.current && prevPhaseRef.current !== state.phase);
      if (phaseChanged) {
        if (state.phase === 'plantao') {
          if (state.plantao?.victimId && !state.plantao.savedByDoctor) {
            soundFx.plantaoBad();
            setActiveClip('kill');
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
          setActiveClip(null);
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
          setActiveClip('fired_assassin');
        }
      }
      if (state.phase === 'lobby') {
        prevVoteResultRoundRef.current = null;
        prevInterrogationRoundRef.current = null;
        setActiveClip(null);
      }

      if (state.cardEvents.length > prevCardCountRef.current) {
        const last = state.cardEvents[state.cardEvents.length - 1];
        if (last?.type === 'silencio_estagiario') {
          soundFx.buzzer();
        } else if (last?.type === 'questionar') {
          soundFx.cardPlayed();
          setActiveClip('interrogation');
        } else {
          soundFx.cardPlayed();
        }
      }
      prevCardCountRef.current = state.cardEvents.length;
    };

    socket.on('tv:state', onTvState);
    emitAck<{ ok: boolean; roomCode?: string; error?: string }>('tv:subscribe', {
      roomCode: initialRoomCode,
    }).then((res) => {
      if (!res.ok) {
        setError(res.error || 'Não foi possível abrir a sala na TV.');
      } else if (res.roomCode && res.roomCode !== initialRoomCode) {
        window.history.replaceState(null, '', `/tv/${res.roomCode}`);
      }
    });

    return () => {
      socket.off('tv:state', onTvState);
    };
  }, [initialRoomCode]);

  const secondsLeft = useCountdown(tvState?.phaseEndsAt ?? null, tvState?.serverNow ?? Date.now());
  const challengeLeft = useCountdown(
    tvState?.activeChallengeTimer?.endsAt ?? null,
    tvState?.serverNow ?? Date.now()
  );

  const toggleMute = () => {
    soundFx.muted = !muted;
    setMuted(!muted);
  };

  if (error) {
    return (
      <div className="tv-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="cartoon-box col-gap" style={{ maxWidth: 460, textAlign: 'center' }}>
          <h2>Ops!</h2>
          <p>{error}</p>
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
        <div className="cartoon-box">Conectando ao escritório...</div>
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
    <div className={`tv-shell ${tvState.blackoutActive && tvState.phase === 'expediente' ? 'blackout' : ''}`}>
      {/* Top Bar */}
      <div className="tv-topbar">
        <div className="row-gap">
          <div className="cartoon-box" style={{ padding: '8px 16px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#a6957a', letterSpacing: 1 }}>ARQUIVO DA SALA</div>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 3, fontFamily: 'Fredoka' }}>
              {tvState.roomCode}
            </div>
          </div>
          <div>
            <h1 style={{ fontSize: 28 }}>{phaseLabel[tvState.phase]}</h1>
            <div className="row-wrap" style={{ marginTop: 4 }}>
              <span className="pill green">
                Vivos: {tvState.players.filter((p) => p.alive).length}
              </span>
              <span className="pill">
                Fantasmas: {tvState.players.filter((p) => !p.alive).length}
              </span>
              {tvState.blackoutActive && (
                <span className="pill red">
                  <Zap size={13} /> Luzes Apagadas (Sem Testemunhas!)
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
          <button type="button" className="btn-ghost" onClick={toggleMute} title="Som da TV">
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
      </div>

      {/* Company Quest Bar during match */}
      {tvState.phase !== 'lobby' && tvState.phase !== 'fim' && (
        <div className="cartoon-box" style={{ padding: '12px 18px' }}>
          <div className="row-gap" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
            <strong>📊 Barra de Quests da Firma (Progresso Coletivo)</strong>
            <strong>
              {tvState.questProgress}/{tvState.questGoal} ({questPct}%)
            </strong>
          </div>
          <div className="quest-bar-outer">
            <div className="quest-bar-inner" style={{ width: `${questPct}%` }} />
          </div>
        </div>
      )}

      {/* PHASE: LOBBY */}
      {tvState.phase === 'lobby' && (
        <div className="tv-lobby-grid">
          <div className="cartoon-box col-gap" style={{ alignItems: 'center', textAlign: 'center' }}>
            <h2>Entre pelo Celular</h2>
            <p style={{ margin: 0, color: '#b8a68a', fontWeight: 700 }}>
              Escaneie o QR Code no mesmo Wi-Fi:
            </p>
            <div
              style={{
                background: '#f4e8d1',
                padding: 14,
                borderRadius: 12,
                border: '2px solid #dc2626',
              }}
            >
              <QRCodeSVG value={tvState.joinUrl} size={210} bgColor="#f4e8d1" fgColor="#0b090a" />
            </div>
            <div className="pill blue" style={{ fontSize: 13, wordBreak: 'break-all' }}>
              {tvState.joinUrl}
            </div>
            <div style={{ fontSize: 13, color: '#a6957a', fontWeight: 700 }}>
              6 a 16 jogadores • O primeiro a entrar é o Anfitrião
            </div>
            <a
              href={`/play/${tvState.roomCode}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
              style={{ textDecoration: 'none', width: '100%' }}
            >
              Abrir Controle em Nova Aba (Teste)
            </a>
          </div>

          <div className="cartoon-box col-gap">
            <div className="row-gap" style={{ justifyContent: 'space-between' }}>
              <h2>Colegas na Sala ({tvState.players.length}/16)</h2>
              <span className="pill">
                Revelar papel ao demitir: {tvState.rules.revealRoleOnVote ? 'Sim' : 'Não (Difícil)'}
              </span>
            </div>

            {tvState.players.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#a6957a', fontWeight: 700 }}>
                Aguardando o primeiro funcionário escanear o QR Code...
              </div>
            ) : (
              <div className="player-grid-tv">
                {tvState.players.map((p) => (
                  <div key={p.id} className="player-card-tv">
                    <AvatarBadge avatar={p.avatar} size={46} disconnected={!p.connected} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 800,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {p.name}
                      </div>
                      <div className="row-wrap" style={{ gap: 4, marginTop: 2 }}>
                        {p.isHost && <span className="pill">Anfitrião</span>}
                        {p.isBot && <span className="pill blue">Bot</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE: TRAILER */}
      {tvState.phase === 'trailer' && (
        <TrailerCinemaPlayer
          tvMuted={muted}
          onEnded={() => emitAck('tv:trailerEnded')}
          onSkip={() => emitAck('tv:skipTrailer')}
        />
      )}

      {/* PHASE: ROLES */}
      {tvState.phase === 'roles' && (
        <div className="cartoon-box" style={{ textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 64 }}>📱👀</div>
          <h2 style={{ fontSize: 40, marginTop: 10 }}>OLHEM SEUS CELULARES!</h2>
          <p style={{ fontSize: 20, fontWeight: 700, color: '#b8a68a' }}>
            Cada pessoa está vendo seu papel secreto e instruções. Não deixe ninguém espiar sua tela!
          </p>
        </div>
      )}

      {/* PHASE: EXPEDIENTE */}
      {tvState.phase === 'expediente' && (
        <div className="tv-map-grid">
          <OfficeMapSvg blackoutActive={tvState.blackoutActive} maxHeight="72vh" />
          <div className="cartoon-box col-gap">
            <h3>Status da Equipe (Localizações em Segredo)</h3>
            <div className="player-grid-tv">
              {tvState.players.map((p) => (
                <div key={p.id} className={`player-card-tv ${!p.alive ? 'dead' : ''}`}>
                  <AvatarBadge avatar={p.avatar} size={40} alive={p.alive} disconnected={!p.connected} />
                  <div>
                    <div style={{ fontWeight: 800 }}>{p.name}</div>
                    <small style={{ color: '#b8a68a', fontWeight: 700 }}>
                      {!p.alive ? '👻 Fantasma' : p.readyForPhase ? '✓ Pronto' : '💼 Trabalhando'}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PHASE: ATAQUE */}
      {tvState.phase === 'ataque' && (
        <div className="cartoon-box dark" style={{ textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 60 }}>🌙🔦</div>
          <h2 style={{ fontSize: 36, marginTop: 10 }}>Luzes baixas no escritório...</h2>
          <p style={{ fontSize: 19, color: '#cbd5e1', fontWeight: 700 }}>
            Fiquem de olhos fechados ou olhem apenas seus celulares enquanto o turno se encerra.
          </p>
        </div>
      )}

      {/* PHASE: PLANTÃO */}
      {tvState.phase === 'plantao' && tvState.plantao && (
        <div className={tvState.plantao.roomId ? 'tv-map-grid' : 'col-gap'}>
          {tvState.plantao.roomId && (
            <OfficeMapSvg highlightRoomId={tvState.plantao.roomId} maxHeight="68vh" />
          )}
          <div className={`news-banner ${tvState.plantao.savedByDoctor || !tvState.plantao.victimId ? 'good' : ''}`}>
            <div className="row-gap" style={{ marginBottom: 10 }}>
              <span className="pill" style={{ background: '#e6d5b8', color: '#120c0d', borderColor: '#f4e8d1' }}>
                📺 PLANTÃO DE NOTÍCIAS DA FIRMA
              </span>
              {tvState.plantao.blackoutUsed && (
                <span className="pill dark">⚡ Queda de energia registrada</span>
              )}
            </div>
            <div className="row-gap" style={{ gap: 20 }}>
              {tvState.plantao.victimAvatar && (
                <AvatarBadge
                  avatar={tvState.plantao.victimAvatar}
                  size={84}
                  alive={tvState.plantao.savedByDoctor}
                />
              )}
              <div>
                <h2 style={{ fontSize: 32 }}>{tvState.plantao.headline}</h2>
                <p style={{ fontSize: 18, margin: '8px 0 0', opacity: 0.95, fontWeight: 700 }}>
                  {tvState.plantao.subheadline}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE: ALIBI */}
      {tvState.phase === 'alibi' && (
        <div className="cartoon-box col-gap">
          <h2>📝 Preencham seus Álibis no Celular</h2>
          <p style={{ margin: 0, color: '#b8a68a', fontWeight: 700 }}>
            Marquem onde estavam e o que faziam — verdade ou mentira!
          </p>
          <div className="player-grid-tv">
            {tvState.players
              .filter((p) => p.alive)
              .map((p) => (
                <div key={p.id} className="player-card-tv">
                  <AvatarBadge avatar={p.avatar} size={42} />
                  <div>
                    <div style={{ fontWeight: 800 }}>{p.name}</div>
                    <span className={`pill ${p.hasSubmittedAlibi ? 'green' : ''}`}>
                      {p.hasSubmittedAlibi ? '✓ Enviado' : 'Escrevendo...'}
                    </span>
                  </div>
                </div>
              ))}
          </div>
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
              <h2 style={{ fontSize: 28 }}>
                {tvState.activeChallengeTimer.kind === 'silencio' ? '🔇' : '🎤'}{' '}
                {tvState.activeChallengeTimer.targetName}: {tvState.activeChallengeTimer.label} —{' '}
                {challengeLeft}s
              </h2>
            </div>
          )}

          {tvState.interrogationAnnouncedRound === tvState.round && (
            <div className="cartoon-box" style={{ background: '#191311', borderColor: '#e6d5b8' }}>
              <div className="row-gap">
                <Search size={24} />
                <strong style={{ fontSize: 18 }}>
                  O Detetive realizou um Interrogatório sigiloso nesta rodada! (Resultado apenas no celular do Detetive)
                </strong>
              </div>
            </div>
          )}

          <div className="tv-map-grid">
            <MeetingTableScene title="REUNIÃO DA FIRMA" maxHeight="68vh" />
            <div className="col-gap">
              {/* Quadro de Álibis */}
              <div className="cartoon-box col-gap">
                <h3>📋 Quadro de Álibis</h3>
                <div className="col-gap">
                  {tvState.alibis.map((a) => (
                    <div
                      key={a.playerId}
                      className="row-gap"
                      style={{
                        background: '#171213',
                        border: '1.5px solid #473234',
                        borderRadius: 10,
                        padding: '8px 12px',
                      }}
                    >
                      <AvatarBadge avatar={a.avatar} size={38} />
                      <div>
                        <strong>{a.playerName}</strong>{' '}
                        <span className="pill blue">{ROOMS_CLIENT[a.roomId].name}</span>
                        <div style={{ fontSize: 13.5, color: '#b8a68a', fontWeight: 700 }}>
                          “{a.actionText}”
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cartas Usadas e Controle */}
              <div className="cartoon-box col-gap">
                <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                  <h3>🃏 Cartas na Mesa</h3>
                  <span className="pill">
                    Encerrar reunião:{' '}
                    {tvState.players.filter((p) => p.alive && p.wantsEndMeeting).length}/
                    {Math.floor(tvState.players.filter((p) => p.alive).length / 2) + 1} votos
                  </span>
                </div>

                {tvState.cardEvents.length === 0 ? (
                  <p style={{ color: '#a6957a', fontWeight: 700 }}>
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
                          padding: 10,
                          alignItems: 'center',
                        }}
                      >
                        <CardArtwork
                          type={ev.type === 'verificar_item' ? 'verso' : ev.type}
                          width={64}
                        />
                        <div style={{ flex: 1 }}>
                          <strong>
                            {ev.actorName} jogou {CARDS_CLIENT[ev.type].name}
                          </strong>
                          {ev.type === 'em_branco' && (
                            <p style={{ margin: '4px 0 0', fontWeight: 700 }}>
                              Para <strong>{ev.targetPlayerName}</strong>: “{ev.questionText}”
                            </p>
                          )}
                          {ev.type === 'verificar_item' && (
                            <p style={{ margin: '4px 0 0', fontWeight: 700, color: '#b8a68a' }}>
                              Verificou sigilosamente o inventário de <strong>{ev.targetPlayerName}</strong>.
                            </p>
                          )}
                          {ev.type === 'questionar' && (
                            <p style={{ margin: '4px 0 0', fontWeight: 700 }}>
                              <strong>{ev.targetPlayerName}</strong> deve responder onde estava e com quem (30s).
                            </p>
                          )}
                          {ev.type === 'camera_seguranca' && ev.targetRoomId && (
                            <p style={{ margin: '4px 0 0', fontWeight: 800, color: '#e6d5b8' }}>
                              📹 Câmera de {ROOMS_CLIENT[ev.targetRoomId].name}:{' '}
                              {ev.cameraCount} pessoa(s) passaram lá nesta rodada!
                            </p>
                          )}
                          {ev.type === 'silencio_estagiario' && (
                            <p style={{ margin: '4px 0 0', fontWeight: 800, color: '#ef4444' }}>
                              🔇 {ev.targetPlayerName} foi silenciado(a) por 30 segundos!
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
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
          <MeetingTableScene title="VOTAÇÃO DO RH" maxHeight="68vh" />
          <div className="cartoon-box col-gap">
            {!tvState.voteResult ? (
              <>
                <h2>🗳️ Votação Aberta nos Celulares</h2>
                <div className="player-grid-tv">
                  {tvState.players
                    .filter((p) => p.alive)
                    .map((p) => (
                      <div key={p.id} className="player-card-tv">
                        <AvatarBadge avatar={p.avatar} size={44} />
                        <div>
                          <div style={{ fontWeight: 800 }}>{p.name}</div>
                          <span className={`pill ${p.hasVoted ? 'green' : ''}`}>
                            {p.hasVoted ? '✓ Votou' : 'Decidindo...'}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </>
            ) : (
              <div className="col-gap">
                <div
                  className={`news-banner ${tvState.voteResult.wasTieOrSkip ? 'good' : ''}`}
                  style={{ padding: 20 }}
                >
                  <div className="row-gap">
                    {tvState.voteResult.firedPlayerAvatar && (
                      <AvatarBadge avatar={tvState.voteResult.firedPlayerAvatar} size={70} alive={false} />
                    )}
                    <div>
                      <h2 style={{ fontSize: 28 }}>{tvState.voteResult.headline}</h2>
                      {tvState.voteResult.firedPlayerId && (
                        <p style={{ margin: '6px 0 0', fontSize: 17, fontWeight: 800 }}>
                          {tvState.voteResult.revealedRole
                            ? `Cargo revelado: ${ROLE_INFO[tvState.voteResult.revealedRole].title}`
                            : 'Modo Difícil: cargo mantido em sigilo!'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                <h3>Votos Revelados:</h3>
                <div className="player-grid-tv">
                  {tvState.voteResult.votes.map((v) => (
                    <div key={v.voterId} className="player-card-tv">
                      <div>
                        <strong>{v.voterName}</strong>
                        <div style={{ fontSize: 13, color: '#b8a68a', fontWeight: 700 }}>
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
            style={{ textAlign: 'center' }}
          >
            <h2 style={{ fontSize: 38 }}>
              {tvState.winner === 'employees'
                ? '🏆 OS FUNCIONÁRIOS VENCERAM!'
                : '🔪 OS ASSASSINOS DOMINARAM A FIRMA!'}
            </h2>
            <p style={{ fontSize: 20, fontWeight: 700, margin: '8px 0 0' }}>{tvState.winReason}</p>
            {tvState.winner && (
              <InlineEventClip
                clipKey={tvState.winner === 'employees' ? 'win_employees' : 'win_assassins'}
                tvMuted={muted}
              />
            )}
          </div>

          <div className="cartoon-box col-gap">
            <h3><Trophy size={18} /> Papéis Revelados</h3>
            <div className="player-grid-tv">
              {tvState.players.map((p) => {
                const role = tvState.revealedRoles?.[p.id];
                const info = role ? ROLE_INFO[role] : null;
                return (
                  <div
                    key={p.id}
                    className="player-card-tv"
                    style={{ background: info?.bg ?? '#140f10' }}
                  >
                    <AvatarBadge avatar={p.avatar} size={46} alive={p.alive} />
                    <div>
                      <div style={{ fontWeight: 800 }}>{p.name}</div>
                      {info && (
                        <span
                          className="pill"
                          style={{ background: '#0b090a', color: info.color, borderColor: info.color }}
                        >
                          {info.title}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Footer legend */}
      {tvState.phase === 'lobby' && (
        <div className="row-wrap" style={{ justifyContent: 'center', opacity: 0.85, fontSize: 13, fontWeight: 700 }}>
          <span><ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> Segredos protegidos no servidor</span>
          <span>•</span>
          <span><AlertTriangle size={14} style={{ verticalAlign: 'middle' }} /> 6–9 jogadores: 1 Assassino | 10–16: 2 Assassinos</span>
        </div>
      )}

      {activeClip && (
        <EventClipOverlay
          clipKey={activeClip}
          tvMuted={muted}
          onDone={() => setActiveClip(null)}
        />
      )}
    </div>
  );
};

const TrailerCinemaPlayer: React.FC<{
  tvMuted: boolean;
  onEnded: () => void;
  onSkip: () => void;
}> = ({ tvMuted, onEnded, onSkip }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [needsUnmute, setNeedsUnmute] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = tvMuted;
    video.play().catch(() => {
      // Browser autoplay policy blocked unmuted playback; fall back to muted autoplay
      video.muted = true;
      setNeedsUnmute(true);
      video.play().catch(() => {});
    });
  }, [tvMuted]);

  const handleEnableSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    setNeedsUnmute(false);
    video.play().catch(() => {});
  };

  return (
    <div
      className="cartoon-box dark col-gap"
      style={{ alignItems: 'center', padding: 18, borderColor: '#dc2626' }}
    >
      <div className="row-gap" style={{ width: '100%', justifyContent: 'space-between' }}>
        <span className="pill red">🎬 ARQUIVO CONFIDENCIAL • TRAILER DE ABERTURA</span>
        <div className="row-gap">
          {needsUnmute && (
            <button type="button" className="btn-secondary" onClick={handleEnableSound}>
              🔊 Ativar Som do Trailer
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onSkip}>
            ⏭️ Pular Trailer
          </button>
        </div>
      </div>

      <video
        ref={videoRef}
        src="/media/intro-trailer.mp4"
        playsInline
        controls
        onEnded={onEnded}
        style={{
          width: '100%',
          maxHeight: '72vh',
          borderRadius: 10,
          border: '2px solid #7f1d1d',
          background: '#000',
        }}
      />
    </div>
  );
};
