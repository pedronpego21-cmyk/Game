import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Lock, MessageSquare, X } from 'lucide-react';
import {
  AVATAR_LIST,
  AvatarId,
  CardInstance,
  CaseReportTag,
  ItemId,
  LobbyRoomMeta,
  PlayerGameState,
  PublicPlayer,
  QuestTask,
  RoomId,
} from '@shared/types';
import {
  CARDS_CLIENT,
  ITEMS_CLIENT,
  NORMAL_ITEMS_CLIENT,
  ROLE_INFO,
  ROOM_LIST_CLIENT,
  ROOMS_CLIENT,
} from '../data/catalog';
import { clearPlayerToken, emitAck, getSocket, loadPlayerToken, savePlayerToken } from '../socket';
import { AvatarBadge } from '../components/AvatarBadge';
import { CrimeDossierCard, REPORT_TAG_META } from '../components/CrimeDossierCard';
import { CardArtwork, ItemIcon } from '../components/GameAssets';
import { OfficeMapSvg } from '../components/OfficeMapSvg';
import { MinigameModal } from '../components/Minigames';
import { TimeRulesEditor } from '../components/TimeRulesEditor';
import { TutorialModal } from '../components/TutorialModal';
import { soundFx } from '../audio/soundFx';

const TUTORIAL_SEEN_KEY = 'rf_tutorial_seen_v1';

interface PhoneScreenProps {
  initialRoomCode?: string;
  onNavigate: (path: string) => void;
}

export const PhoneScreen: React.FC<PhoneScreenProps> = ({ initialRoomCode }) => {
  const [roomCode, setRoomCode] = useState((initialRoomCode || '').toUpperCase());
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>('avatar_1');
  const [lobbyMeta, setLobbyMeta] = useState<LobbyRoomMeta | null>(null);
  const [playerState, setPlayerState] = useState<PlayerGameState | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showTutorial, setShowTutorial] = useState(false);

  // Expediente tabs & minigame
  const [tab, setTab] = useState<'mapa' | 'mochila' | 'fichas'>('mapa');
  const [activeMinigameQuest, setActiveMinigameQuest] = useState<QuestTask | null>(null);
  const [notes, setNotes] = useState('');

  // Dossiers & Reports modal
  const [showDossierHub, setShowDossierHub] = useState(false);
  const [selectedDossierId, setSelectedDossierId] = useState<string | null>(null);
  const [reportTag, setReportTag] = useState<CaseReportTag>('suspeito');
  const [reportText, setReportText] = useState('');

  // Assassin chat
  const [chatText, setChatText] = useState('');
  const [showAssassinChat, setShowAssassinChat] = useState(false);
  const [seenAssassinMsgs, setSeenAssassinMsgs] = useState(0);

  // Alibi form
  const [alibiRoom, setAlibiRoom] = useState<RoomId>('recepcao');
  const [alibiAction, setAlibiAction] = useState('Fazendo minha quest');

  // Card play modal
  const [playingCard, setPlayingCard] = useState<CardInstance | null>(null);
  const [cardTargetPlayer, setCardTargetPlayer] = useState('');
  const [cardTargetRoom, setCardTargetRoom] = useState<RoomId>('recepcao');
  const [cardTargetItem, setCardTargetItem] = useState<ItemId>('pendrive');
  const [cardQuestion, setCardQuestion] = useState('');

  // Detective interrogation target
  const [interrogateTarget, setInterrogateTarget] = useState('');

  // Countdown
  const [secondsLeft, setSecondsLeft] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    try {
      if (!localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        setShowTutorial(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const closeTutorial = () => {
    setShowTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const socket = getSocket();
    const onPlayerState = (st: PlayerGameState) => {
      setPlayerState(st);
      setRoomCode(st.roomCode);
      if (st.currentRoomId && st.phase === 'alibi') {
        setAlibiRoom(st.currentRoomId);
      }
    };
    const onLobbyMeta = (meta: LobbyRoomMeta) => {
      setLobbyMeta(meta);
    };

    socket.on('player:state', onPlayerState);
    socket.on('lobby:meta', onLobbyMeta);

    if (initialRoomCode) {
      const code = initialRoomCode.toUpperCase();
      const savedToken = loadPlayerToken(code);
      if (savedToken) {
        emitAck<{ ok: boolean; state?: PlayerGameState }>('player:reconnect', {
          roomCode: code,
          playerToken: savedToken,
        }).then((res) => {
          if (res.ok && res.state) {
            setPlayerState(res.state);
          } else {
            clearPlayerToken(code);
          }
        });
      }
    }

    return () => {
      socket.off('player:state', onPlayerState);
      socket.off('lobby:meta', onLobbyMeta);
    };
  }, [initialRoomCode]);

  // Watch room lobby in real time before joining so taken avatars lock immediately
  useEffect(() => {
    if (playerState) return;
    const clean = roomCode.trim().toUpperCase();
    if (clean.length < 4) {
      setLobbyMeta(null);
      return;
    }
    emitAck<{ ok: boolean; meta?: LobbyRoomMeta }>('room:watchLobby', { roomCode: clean }).then(
      (res) => {
        if (res?.ok && res.meta) {
          setLobbyMeta(res.meta);
        } else {
          setLobbyMeta(null);
        }
      }
    );
  }, [roomCode, playerState]);

  // Auto-switch away from a newly locked avatar
  useEffect(() => {
    if (!lobbyMeta) return;
    const takenSet = new Set(lobbyMeta.takenAvatars.map((t) => t.avatar));
    if (takenSet.size < AVATAR_LIST.length && takenSet.has(avatar)) {
      const nextFree = AVATAR_LIST.find((a) => !takenSet.has(a.id));
      if (nextFree) setAvatar(nextFree.id);
    }
  }, [lobbyMeta, avatar]);

  // Track unread assassin chat messages
  useEffect(() => {
    if (showAssassinChat && playerState) {
      setSeenAssassinMsgs(playerState.assassinChat.length);
    }
  }, [showAssassinChat, playerState?.assassinChat.length]);

  useEffect(() => {
    const update = () => {
      if (!playerState?.phaseEndsAt) {
        setSecondsLeft(0);
        return;
      }
      const diff = playerState.phaseEndsAt - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(diff / 1000)));
    };
    update();
    const id = setInterval(update, 300);
    return () => clearInterval(id);
  }, [playerState?.phaseEndsAt]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = roomCode.trim().toUpperCase();
    if (!code) {
      setError('Digite o cÃ³digo da sala que aparece na TV.');
      return;
    }
    const existingToken = loadPlayerToken(code) || undefined;
    const res = await emitAck<{
      ok: boolean;
      error?: string;
      playerToken?: string;
      state?: PlayerGameState;
    }>('player:join', {
      roomCode: code,
      name,
      avatar,
      playerToken: existingToken,
    });

    if (!res.ok) {
      setError(res.error || 'Erro ao entrar na sala.');
      return;
    }
    if (res.playerToken) {
      savePlayerToken(code, res.playerToken);
    }
    if (res.state) {
      soundFx.join();
      setPlayerState(res.state);
      window.history.replaceState(null, '', `/play/${code}`);
    }
  };

  const runAction = async (event: string, payload?: unknown) => {
    const res = await emitAck<{ ok: boolean; error?: string }>(event, payload);
    if (!res?.ok && res?.error) {
      showToast(res.error);
      soundFx.buzzer();
    }
    return res;
  };

  // ==================== NOT JOINED YET ====================
  if (!playerState) {
    const takenMap = new Map<AvatarId, string>(
      (lobbyMeta?.takenAvatars ?? []).map((t) => [t.avatar, t.playerName])
    );
    const allTenTaken = takenMap.size >= AVATAR_LIST.length;

    return (
      <div className="phone-shell">
        <div className="cartoon-box col-gap">
          <div className="row-gap" style={{ justifyContent: 'space-between' }}>
            <span className="pill">ðŸ“± DossiÃª Secreto</span>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => setShowTutorial(true)}
            >
              <BookOpen size={14} /> Como Jogar
            </button>
          </div>
          <div style={{ textAlign: 'center' }}>
            <h1 style={{ fontSize: 28 }}>Entrar na Firma</h1>
          </div>

          {error && <p className="error-inline">{error}</p>}

          <form onSubmit={handleJoin} className="col-gap">
            <label>
              <strong>CÃ³digo da Sala (na TV)</strong>
              <input
                className="input-field"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Ex: ABCD"
                maxLength={6}
                style={{ textTransform: 'uppercase', letterSpacing: 2, marginTop: 4 }}
              />
            </label>

            <label>
              <strong>Seu Nome</strong>
              <input
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Como a firma te conhece"
                maxLength={20}
                style={{ marginTop: 4 }}
              />
            </label>

            <div>
              <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                <strong>Escolha sua Ficha de Personagem</strong>
                {lobbyMeta && (
                  <span className="pill blue" style={{ fontSize: 11 }}>
                    {lobbyMeta.playerCount}/16 na sala
                  </span>
                )}
              </div>
              <small style={{ display: 'block', marginTop: 2 }}>
                Personagens escolhidos ficam travados para outros jogadores.
              </small>
              <div className="avatar-dossier-picker" style={{ marginTop: 8 }}>
                {AVATAR_LIST.map((av) => {
                  const takenBy = takenMap.get(av.id);
                  const isLocked = Boolean(takenBy) && !allTenTaken;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      disabled={isLocked}
                      className={`avatar-dossier-opt ${avatar === av.id ? 'selected' : ''} ${isLocked ? 'locked' : ''}`}
                      onClick={() => setAvatar(av.id)}
                    >
                      <AvatarBadge avatar={av.id} size={42} alive={!isLocked} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 800, color: '#f4e8d1' }}>
                          {av.badgeCode} â€¢ {av.label}
                        </div>
                        <div
                          style={{
                            fontSize: 10.5,
                            color: isLocked ? '#fca5a5' : '#b8a68a',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {isLocked ? `ðŸ”’ Em uso (${takenBy})` : av.jobTitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="btn-success" style={{ padding: 14, fontSize: 17 }}>
              Bater o Ponto e Entrar âœ“
            </button>
          </form>
        </div>

        <TutorialModal open={showTutorial} onClose={closeTutorial} />
      </div>
    );
  }

  const roleInfo = playerState.role ? ROLE_INFO[playerState.role] : null;
  const isAssassin = playerState.role === 'assassin';
  const isGhost = !playerState.self.alive;
  const currentRoom = playerState.currentRoomId ? ROOMS_CLIENT[playerState.currentRoomId] : null;
  const aliveOthers = playerState.players.filter((p) => p.alive && p.id !== playerState.selfId);

  return (
    <div className="phone-shell">
      {/* Top Status Bar */}
      <div className="cartoon-box phone-topbar" style={{ padding: '10px 12px' }}>
        <div className="row-gap">
          <AvatarBadge avatar={playerState.self.avatar} size={40} alive={playerState.self.alive} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>
              {playerState.self.name} {playerState.self.isHost && 'ðŸ‘‘'}
            </div>
            <div className="row-wrap" style={{ gap: 4 }}>
              <span className="pill" style={{ fontSize: 11, padding: '2px 7px' }}>
                Sala {playerState.roomCode}
              </span>
              {roleInfo && (
                <span
                  className="pill"
                  style={{
                    fontSize: 11,
                    padding: '2px 7px',
                    background: '#0b090a',
                    borderColor: roleInfo.color,
                    color: roleInfo.color,
                  }}
                >
                  {isGhost ? 'ðŸ‘» Fantasma' : roleInfo.title}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="row-gap" style={{ gap: 6 }}>
          {playerState.phase !== 'lobby' && playerState.phase !== 'trailer' && (
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '5px 8px', fontSize: 12 }}
              onClick={() => setShowDossierHub(true)}
              title="Fichas & RelatÃ³rios"
            >
              <FileText size={15} /> Fichas
            </button>
          )}
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '5px 8px', fontSize: 12 }}
            onClick={() => setShowTutorial(true)}
            title="Como Jogar"
          >
            <BookOpen size={15} />
          </button>
          {playerState.phaseEndsAt && (
            <div className="pill dark" style={{ fontSize: 14 }}>
              â± {secondsLeft}s
            </div>
          )}
        </div>
      </div>

      {toast && <div className="error-inline">{toast}</div>}

      {isGhost && playerState.phase !== 'fim' && (
        <div className="cartoon-box" style={{ background: '#171415', borderColor: '#52525b', padding: 10 }}>
          <strong>ðŸ‘» VocÃª foi afastado(a) e virou Fantasma!</strong>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#b8a68a' }}>
            Continue fazendo suas quests para ajudar os colegas, mas vocÃª nÃ£o pode falar nem votar.
          </div>
        </div>
      )}

      {/* ==================== LOBBY ==================== */}
      {playerState.phase === 'lobby' && (
        <div className="col-gap">
          <div className="cartoon-box col-gap" style={{ textAlign: 'center' }}>
            <h2>Na RecepÃ§Ã£o ({playerState.players.length}/16)</h2>
            <p style={{ margin: 0, color: '#b8a68a', fontWeight: 700 }}>
              {playerState.self.isHost
                ? 'VocÃª Ã© o AnfitriÃ£o! Ajuste os tempos e regras e inicie quando todos entrarem.'
                : 'Aguardando o AnfitriÃ£o iniciar a partida...'}
            </p>
            <button
              type="button"
              className="btn-ghost"
              style={{ alignSelf: 'center', fontSize: 13 }}
              onClick={async () => {
                const res = await runAction('player:leaveLobby');
                if (res?.ok) {
                  clearPlayerToken(playerState.roomCode);
                  setName(playerState.self.name);
                  setPlayerState(null);
                }
              }}
            >
              <Lock size={14} /> Trocar Personagem / Sair do Lobby
            </button>
          </div>

          {playerState.self.isHost && (
            <div className="cartoon-box col-gap">
              <h3>âš™ï¸ Regras do AnfitriÃ£o</h3>

              <label className="row-gap" style={{ justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700 }}>Revelar papel ao demitir</span>
                <input
                  type="checkbox"
                  checked={playerState.rules.revealRoleOnVote}
                  onChange={(e) => runAction('host:rules', { revealRoleOnVote: e.target.checked })}
                  style={{ width: 22, height: 22 }}
                />
              </label>

              <label className="row-gap" style={{ justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700 }}>Exibir trailer na abertura</span>
                <input
                  type="checkbox"
                  checked={playerState.rules.playIntroTrailer}
                  onChange={(e) => runAction('host:rules', { playIntroTrailer: e.target.checked })}
                  style={{ width: 22, height: 22 }}
                />
              </label>

              <TimeRulesEditor
                compact
                rules={playerState.rules}
                onUpdate={(partial) => runAction('host:rules', partial)}
              />

              <div className="row-gap">
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => runAction('host:addBots', { targetTotal: 6 })}
                >
                  ðŸ¤– Completar com Bots (6)
                </button>
                {playerState.players.some((p) => p.isBot) && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => runAction('host:removeBots')}
                  >
                    Remover Bots
                  </button>
                )}
              </div>

              <button
                type="button"
                className="btn-success"
                style={{ padding: 14, fontSize: 17 }}
                onClick={() => runAction('host:start')}
              >
                ðŸš€ Iniciar Partida ({playerState.players.length}/6+ jogadores)
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== TRAILER ==================== */}
      {playerState.phase === 'trailer' && (
        <div className="cartoon-box dark col-gap" style={{ textAlign: 'center', padding: 28 }}>
          <div style={{ fontSize: 44 }}>ðŸŽ¬ðŸ“º</div>
          <h2>OLHEM PARA A TV!</h2>
          <p style={{ color: '#b8a68a', fontWeight: 700, margin: 0 }}>
            O trailer de abertura estÃ¡ passando no telÃ£o. Logo apÃ³s, seu papel secreto serÃ¡ revelado aqui.
          </p>
          {playerState.self.isHost && (
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: 8 }}
              onClick={() => runAction('host:skipTrailer')}
            >
              â­ï¸ Pular Trailer
            </button>
          )}
        </div>
      )}

      {/* ==================== ROLES REVEAL ==================== */}
      {playerState.phase === 'roles' && roleInfo && (
        <div
          className="cartoon-box col-gap"
          style={{ background: roleInfo.bg, borderColor: roleInfo.color, textAlign: 'center' }}
        >
          <span className="pill dark" style={{ alignSelf: 'center' }}>
            CONFIDENCIAL â€” NÃƒO MOSTRE A NINGUÃ‰M
          </span>
          <h2 style={{ fontSize: 32, color: roleInfo.color }}>{roleInfo.title}</h2>
          <strong>{roleInfo.subtitle}</strong>
          <p style={{ fontWeight: 700, lineHeight: 1.4 }}>{roleInfo.instructions}</p>
          {isAssassin && playerState.fellowAssassins.length > 0 && (
            <div className="cartoon-box" style={{ background: '#260b0e', borderColor: '#ef4444' }}>
              <strong>ðŸ¤ Parceiro(a) Assassino(a):</strong>
              <div>{playerState.fellowAssassins.map((f) => f.name).join(', ')}</div>
            </div>
          )}
        </div>
      )}

      {/* ==================== EXPEDIENTE ==================== */}
      {playerState.phase === 'expediente' && (
        <div className="col-gap">
          <div className="tab-bar">
            <button
              type="button"
              className={`tab-btn ${tab === 'mapa' ? 'active' : ''}`}
              onClick={() => setTab('mapa')}
            >
              ðŸ—ºï¸ Mapa & Quests
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'mochila' ? 'active' : ''}`}
              onClick={() => setTab('mochila')}
            >
              ðŸŽ’ Itens ({playerState.inventory.length}/3)
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'fichas' ? 'active' : ''}`}
              onClick={() => setTab('fichas')}
            >
              ðŸ“‚ Fichas ({playerState.reports.length})
            </button>
          </div>

          {tab === 'mapa' && (
            <div className="col-gap">
              <div className="cartoon-box col-gap" style={{ padding: 10 }}>
                <strong style={{ fontSize: 14 }}>Toque em um cÃ´modo para entrar:</strong>
                <OfficeMapSvg
                  compact
                  selectedRoomId={playerState.currentRoomId}
                  onSelectRoom={(rid) => runAction('player:selectRoom', { roomId: rid })}
                  inventory={playerState.inventory}
                  isAssassin={isAssassin}
                  isGhost={isGhost}
                  blackoutActive={playerState.blackoutActive}
                />
              </div>

              {currentRoom && (
                <div className="cartoon-box col-gap">
                  <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                    <h3>ðŸ“ {currentRoom.name}</h3>
                    {playerState.playersInCurrentRoom.length > 0 && !isGhost && (
                      <span className="pill blue">
                        Aqui: {playerState.playersInCurrentRoom.map((p) => p.name).join(', ')}
                      </span>
                    )}
                  </div>

                  {/* Quest in this room */}
                  {playerState.quests
                    .filter((q) => !q.completed && q.roomId === currentRoom.id)
                    .map((q) => (
                      <div
                        key={q.id}
                        className="cartoon-box"
                        style={{ background: '#1c1512', borderColor: '#73634b', padding: 12 }}
                      >
                        <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                          <div>
                            <strong>
                              {q.isFake ? 'ðŸŽ­ Quest Falsa: ' : 'âœ… Quest: '}
                              {q.title}
                            </strong>
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b8a68a' }}>
                              {q.minigameTitle}
                              {q.requiredItem && !isAssassin && !isGhost
                                ? ` â€¢ Exige: ${ITEMS_CLIENT[q.requiredItem].name}`
                                : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() => setActiveMinigameQuest(q)}
                          >
                            Jogar
                          </button>
                        </div>
                      </div>
                    ))}

                  {/* Items to pick up in this room */}
                  {!isGhost && (
                    <div className="col-gap">
                      <strong style={{ fontSize: 13 }}>Itens neste cÃ´modo:</strong>
                      <div className="row-wrap">
                        {[
                          ...currentRoom.pickupItems,
                          ...(isAssassin ? currentRoom.assassinPickupItems : []),
                        ].map((itemId) => {
                          const def = ITEMS_CLIENT[itemId];
                          const has = playerState.inventory.includes(itemId);
                          return (
                            <button
                              key={itemId}
                              type="button"
                              disabled={has}
                              className={def.category === 'Assassino' ? 'btn-danger' : 'btn-secondary'}
                              style={{ fontSize: 13, padding: '6px 10px' }}
                              onClick={() => runAction('player:pickupItem', { itemId })}
                            >
                              <ItemIcon itemId={itemId} size={26} />
                              <span>{has ? `âœ“ ${def.name}` : `+ ${def.name}`}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Quests Summary */}
              <div className="cartoon-box col-gap">
                <strong>
                  {isAssassin ? 'ðŸŽ­ Suas Quests Falsas (Fingimento)' : 'ðŸ“‹ Suas Quests Ativas'}
                </strong>
                {playerState.quests
                  .filter((q) => !q.completed)
                  .map((q) => (
                    <div
                      key={q.id}
                      className="row-gap"
                      style={{
                        justifyContent: 'space-between',
                        background: '#151011',
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1.5px solid #3f2b2d',
                      }}
                    >
                      <div>
                        <strong>{q.title}</strong>
                        <div style={{ fontSize: 12, color: '#b8a68a', fontWeight: 700 }}>
                          Sala: {ROOMS_CLIENT[q.roomId].name}
                          {q.requiredItem ? ` â€¢ Item: ${ITEMS_CLIENT[q.requiredItem].name}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={() => runAction('player:selectRoom', { roomId: q.roomId })}
                      >
                        Ir lÃ¡
                      </button>
                    </div>
                  ))}
              </div>

              {/* Doctor Protect */}
              {playerState.role === 'doctor' && !isGhost && (
                <div className="cartoon-box col-gap" style={{ background: '#161310', borderColor: '#e6d5b8' }}>
                  <h3>ðŸ©º ProteÃ§Ã£o MÃ©dica da Rodada</h3>
                  <div className="row-wrap">
                    {playerState.players
                      .filter((p) => p.alive)
                      .map((p) => {
                        const isLast = p.id === playerState.doctorLastProtectedId;
                        const isSelfBlocked =
                          p.id === playerState.selfId && playerState.doctorSelfProtectUsed;
                        const selected = p.id === playerState.doctorProtectedId;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={isLast || isSelfBlocked}
                            className={selected ? 'btn-success' : 'btn-ghost'}
                            onClick={() => runAction('doctor:protect', { targetId: p.id })}
                          >
                            {selected ? 'ðŸ›¡ï¸ ' : ''}
                            {p.name}
                            {p.id === playerState.selfId ? ' (VocÃª)' : ''}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {!isGhost && (
                <button
                  type="button"
                  className={playerState.self.readyForPhase ? 'btn-success' : 'btn-secondary'}
                  disabled={playerState.self.readyForPhase}
                  onClick={() => runAction('player:readyExpediente')}
                >
                  {playerState.self.readyForPhase
                    ? 'âœ“ Pronto! Aguardando colegas...'
                    : 'âœ“ Terminei minhas aÃ§Ãµes no Expediente'}
                </button>
              )}
            </div>
          )}

          {tab === 'mochila' && (
            <div className="col-gap">
              <div className="cartoon-box col-gap">
                <h3>ðŸŽ’ Seu InventÃ¡rio ({playerState.inventory.length}/3)</h3>
                {playerState.inventory.length === 0 ? (
                  <p style={{ color: '#a6957a', fontWeight: 700, margin: 0 }}>
                    Mochila vazia. Entre nos cÃ´modos para pegar chaves e itens.
                  </p>
                ) : (
                  playerState.inventory.map((id) => {
                    const item = ITEMS_CLIENT[id];
                    return (
                      <div
                        key={id}
                        className="row-gap"
                        style={{
                          justifyContent: 'space-between',
                          background: '#171213',
                          padding: 10,
                          borderRadius: 8,
                          border: '1.5px solid #4a3537',
                        }}
                      >
                        <div className="row-gap">
                          <ItemIcon itemId={id} size={42} />
                          <div>
                            <strong>{item.name}</strong>
                            <div style={{ fontSize: 12, color: '#b8a68a', fontWeight: 700 }}>
                              {item.effect}
                              {item.disguiseName ? ` (Disfarce: ${item.disguiseName})` : ''}
                            </div>
                          </div>
                        </div>
                        {id !== 'grampeador_turbinado' && (
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => runAction('player:dropItem', { itemId: id })}
                          >
                            Soltar
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Assassin secret powers */}
              {isAssassin && !isGhost && (
                <div className="cartoon-box col-gap" style={{ background: '#1d0b0d', borderColor: '#dc2626' }}>
                  <h3>ðŸ”ª Recursos do Assassino</h3>
                  {playerState.inventory.includes('disjuntor') && !playerState.disjuntorUsed && (
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => runAction('assassin:useDisjuntor')}
                    >
                      âš¡ Acionar Disjuntor (Apagar Luzes & Anular Testemunhas)
                    </button>
                  )}

                  {playerState.inventory.includes('cracha_clonado') &&
                    !playerState.clonedBadgeUsed && (
                      <button
                        type="button"
                        className={playerState.clonedBadgeArmed ? 'btn-success' : 'btn-secondary'}
                        onClick={() => runAction('assassin:toggleClonedBadge')}
                      >
                        {playerState.clonedBadgeArmed
                          ? 'âœ“ CrachÃ¡ Clonado ARMADO (falsifica prÃ³xima verificaÃ§Ã£o)'
                          : 'ðŸªª Armar CrachÃ¡ Clonado'}
                      </button>
                    )}

                  <div>
                    <strong style={{ fontSize: 13 }}>ðŸŽ­ Blefe de Itens (o que vocÃª diz ter):</strong>
                    <div className="row-wrap" style={{ marginTop: 6 }}>
                      {NORMAL_ITEMS_CLIENT.map((itemId) => {
                        const active = playerState.bluffDeclaredItems.includes(itemId);
                        return (
                          <button
                            key={itemId}
                            type="button"
                            className={active ? 'btn-primary' : 'btn-ghost'}
                            style={{ fontSize: 12, padding: '5px 8px' }}
                            onClick={() => {
                              const next = active
                                ? playerState.bluffDeclaredItems.filter((x) => x !== itemId)
                                : [...playerState.bluffDeclaredItems, itemId].slice(0, 3);
                              runAction('assassin:setBluff', { items: next });
                            }}
                          >
                            <ItemIcon itemId={itemId} size={20} />
                            <span>{ITEMS_CLIENT[itemId].name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {playerState.fellowAssassins.length > 0 && (
                    <div className="col-gap" style={{ marginTop: 6 }}>
                      <strong style={{ fontSize: 13 }}>ðŸ’¬ Chat Secreto dos Assassinos</strong>
                      <div
                        style={{
                          maxHeight: 130,
                          overflowY: 'auto',
                          background: '#090708',
                          border: '1.5px solid #522529',
                          borderRadius: 8,
                          padding: 8,
                        }}
                      >
                        {playerState.assassinChat.length === 0 ? (
                          <small style={{ color: '#a6957a' }}>Combinem quem vai atacar...</small>
                        ) : (
                          playerState.assassinChat.map((m) => (
                            <div key={m.id} style={{ fontSize: 13 }}>
                              <strong>{m.senderName}:</strong> {m.text}
                            </div>
                          ))
                        )}
                      </div>
                      <form
                        className="row-gap"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!chatText.trim()) return;
                          runAction('assassin:chat', { text: chatText });
                          setChatText('');
                        }}
                      >
                        <input
                          className="input-field"
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          placeholder="Mensagem secreta..."
                        />
                        <button type="submit" className="btn-danger">
                          Enviar
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* Detective 1x power */}
              {playerState.role === 'detective' && !isGhost && (
                <DetectiveBox
                  playerState={playerState}
                  targetId={interrogateTarget}
                  setTargetId={setInterrogateTarget}
                  onInterrogate={(tid) => runAction('detective:interrogate', { targetId: tid })}
                />
              )}
            </div>
          )}

          {tab === 'fichas' && (
            <div className="col-gap">
              <div className="cartoon-box col-gap">
                <h3>ðŸ“‚ Fichas Criminais da Firma</h3>
                <small>Toque em qualquer ficha para ver detalhes e escrever relatÃ³rios.</small>
                <div className="col-gap">
                  {playerState.players.map((p) => (
                    <CrimeDossierCard
                      key={p.id}
                      player={p}
                      compact
                      revealedRole={
                        p.id === playerState.selfId
                          ? playerState.role
                          : playerState.revealedRoles?.[p.id] ?? null
                      }
                      reports={playerState.reports}
                      onClick={() => setSelectedDossierId(p.id)}
                    />
                  ))}
                </div>
              </div>

              <div className="cartoon-box col-gap">
                <h3>ðŸ“ AnotaÃ§Ãµes Secretas (SÃ³ vocÃª vÃª)</h3>
                <textarea
                  className="input-field"
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Anote suspeitos, Ã¡libis e contradiÃ§Ãµes..."
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== ATAQUE ==================== */}
      {playerState.phase === 'ataque' && (
        <div className="cartoon-box col-gap" style={{ textAlign: 'center' }}>
          {isAssassin && !isGhost ? (
            <>
              <h2 style={{ color: '#ef4444' }}>ðŸ”ª Hora do Ataque</h2>
              {playerState.attackUsedThisRound ? (
                <p style={{ fontWeight: 700 }}>
                  âœ“ Ataque desta rodada jÃ¡ foi confirmado! Aguarde o PlantÃ£o.
                </p>
              ) : !playerState.currentRoomId ? (
                <p style={{ fontWeight: 700 }}>VocÃª nÃ£o escolheu um cÃ´modo nesta rodada.</p>
              ) : (
                <>
                  <p style={{ fontWeight: 700 }}>
                    Colegas em <strong>{ROOMS_CLIENT[playerState.currentRoomId].name}</strong>:
                  </p>
                  {playerState.playersInCurrentRoom.filter(
                    (p) => !playerState.fellowAssassins.some((f) => f.id === p.id)
                  ).length === 0 ? (
                    <p style={{ color: '#a6957a', fontWeight: 700 }}>
                      NinguÃ©m vulnerÃ¡vel nesse cÃ´modo agora.
                    </p>
                  ) : (
                    <div className="col-gap">
                      {playerState.playersInCurrentRoom
                        .filter((p) => !playerState.fellowAssassins.some((f) => f.id === p.id))
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className="btn-danger"
                            onClick={() => runAction('assassin:attack', { targetId: p.id })}
                          >
                            ðŸ”ª Eliminar {p.name}
                          </button>
                        ))}
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <div style={{ fontSize: 44 }}>ðŸŒ™</div>
              <h2>Fim do Expediente</h2>
              <p style={{ color: '#b8a68a', fontWeight: 700 }}>
                Olhe apenas para sua tela atÃ© o PlantÃ£o de NotÃ­cias comeÃ§ar...
              </p>
            </>
          )}
        </div>
      )}

      {/* ==================== PLANTÃƒO ==================== */}
      {playerState.phase === 'plantao' && (
        <div className="col-gap">
          {playerState.plantao && (
            <div className="cartoon-box col-gap">
              <span className="pill red">ðŸ“º PLANTÃƒO DA FIRMA</span>
              <h2>{playerState.plantao.headline}</h2>
              <p style={{ margin: 0, fontWeight: 700, color: '#b8a68a' }}>
                {playerState.plantao.subheadline}
              </p>
            </div>
          )}

          {playerState.witnessClue && (
            <div className="cartoon-box col-gap" style={{ background: '#261d12', borderColor: '#e6d5b8' }}>
              <h3>ðŸ•µï¸ PISTA DE TESTEMUNHA (SECRETA)</h3>
              <p style={{ margin: 0, fontWeight: 700 }}>
                VocÃª estava em <strong>{ROOMS_CLIENT[playerState.witnessClue.roomId].name}</strong> na hora do ataque! Um destes dois colegas Ã© o assassino:
              </p>
              <div className="grid-2">
                {playerState.witnessClue.suspects.map((s) => (
                  <div
                    key={s.id}
                    className="cartoon-box row-gap"
                    style={{ padding: 10, background: '#110d0e', borderColor: '#dc2626' }}
                  >
                    <AvatarBadge avatar={s.avatar} size={36} />
                    <strong>{s.name}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== ALIBI ==================== */}
      {playerState.phase === 'alibi' && (
        <div className="cartoon-box col-gap">
          <h3>ðŸ“ Seu Ãlibi para a TV</h3>
          {isGhost ? (
            <p style={{ fontWeight: 700, color: '#a6957a' }}>Fantasmas nÃ£o declaram Ã¡libi.</p>
          ) : playerState.self.hasSubmittedAlibi ? (
            <p style={{ fontWeight: 800, color: '#e6d5b8' }}>
              âœ“ Ãlibi enviado! Aguardando os colegas...
            </p>
          ) : (
            <form
              className="col-gap"
              onSubmit={(e) => {
                e.preventDefault();
                runAction('player:submitAlibi', {
                  roomId: alibiRoom,
                  actionText: alibiAction,
                });
              }}
            >
              <label>
                <strong>Onde vocÃª diz que estava?</strong>
                <select
                  className="select-field"
                  value={alibiRoom}
                  onChange={(e) => setAlibiRoom(e.target.value as RoomId)}
                  style={{ marginTop: 4 }}
                >
                  {ROOM_LIST_CLIENT.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <strong>O que estava fazendo?</strong>
                <input
                  className="input-field"
                  value={alibiAction}
                  onChange={(e) => setAlibiAction(e.target.value)}
                  maxLength={60}
                  style={{ marginTop: 4 }}
                />
              </label>

              <button type="submit" className="btn-primary">
                Publicar Ãlibi no TelÃ£o
              </button>
            </form>
          )}
        </div>
      )}

      {/* ==================== REUNIÃƒO ==================== */}
      {playerState.phase === 'reuniao' && (
        <div className="col-gap">
          {/* Hand of Cards */}
          {!isGhost && (
            <div className="cartoon-box col-gap">
              <h3>ðŸƒ Suas Cartas ({playerState.cards.length}/2)</h3>
              {playerState.cards.length === 0 ? (
                <p style={{ color: '#a6957a', fontWeight: 700, margin: 0 }}>
                  Sem cartas no momento (ganha 1 a cada 2 rodadas).
                </p>
              ) : (
                playerState.cards.map((c) => {
                  const def = CARDS_CLIENT[c.type];
                  return (
                    <div
                      key={c.id}
                      className="cartoon-box"
                      style={{ background: '#191311', borderColor: '#73634b', padding: 12 }}
                    >
                      <div className="row-gap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <div className="row-gap" style={{ alignItems: 'center' }}>
                          <CardArtwork type={c.type} width={76} />
                          <div>
                            <strong style={{ fontSize: 16 }}>{def.name}</strong>
                            <div style={{ fontSize: 12.5, color: '#b8a68a', fontWeight: 700, marginTop: 4 }}>
                              {def.description}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => {
                            setPlayingCard(c);
                            setCardTargetPlayer(aliveOthers[0]?.id ?? '');
                          }}
                        >
                          Usar
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Private Verification Results */}
          {playerState.verifyResults.length > 0 && (
            <div className="cartoon-box col-gap" style={{ background: '#191311', borderColor: '#e6d5b8' }}>
              <h3>ðŸ”Ž VerificaÃ§Ãµes Sigilosas (SÃ³ vocÃª vÃª)</h3>
              {playerState.verifyResults.map((vr, i) => (
                <div key={`${vr.cardId}_${i}`} style={{ fontSize: 14, fontWeight: 700 }}>
                  â€¢ <strong>{vr.targetName}</strong>{' '}
                  {vr.hasItem ? 'âœ… TEM' : 'âŒ NÃƒO TEM'}{' '}
                  <strong>{ITEMS_CLIENT[vr.itemId].name}</strong>
                  <div style={{ fontSize: 12, color: '#b8a68a' }}>
                    Objetos vistos na pasta:{' '}
                    {vr.visibleInventoryDisguised.length > 0
                      ? vr.visibleInventoryDisguised.join(', ')
                      : 'Nenhum'}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Detective Interrogation in Meeting */}
          {playerState.role === 'detective' && !isGhost && (
            <DetectiveBox
              playerState={playerState}
              targetId={interrogateTarget}
              setTargetId={setInterrogateTarget}
              onInterrogate={(tid) => runAction('detective:interrogate', { targetId: tid })}
            />
          )}

          {/* Meeting Controls */}
          {!isGhost && (
            <div className="cartoon-box col-gap">
              <button
                type="button"
                className={playerState.self.wantsEndMeeting ? 'btn-success' : 'btn-secondary'}
                onClick={() => runAction('player:toggleEndMeeting')}
              >
                {playerState.self.wantsEndMeeting
                  ? 'âœ“ Votou para Encerrar ReuniÃ£o'
                  : 'â­ï¸ Votar para Encerrar ReuniÃ£o'}
              </button>

              {playerState.self.isHost && (
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={playerState.meetingExtensionsUsed >= playerState.maxMeetingExtensions}
                  onClick={() => runAction('host:extendMeeting')}
                >
                  â±ï¸ +2 min na ReuniÃ£o ({playerState.meetingExtensionsUsed}/
                  {playerState.maxMeetingExtensions})
                </button>
              )}
            </div>
          )}

          <div className="cartoon-box col-gap">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowDossierHub(true)}
            >
              <FileText size={16} /> Abrir Fichas Criminais & Escrever RelatÃ³rios ({playerState.reports.length})
            </button>
            <strong>ðŸ“ AnotaÃ§Ãµes Secretas RÃ¡pidas</strong>
            <textarea
              className="input-field"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="AnotaÃ§Ãµes da discussÃ£o (sÃ³ vocÃª vÃª)..."
            />
          </div>
        </div>
      )}

      {/* ==================== VOTAÃ‡ÃƒO ==================== */}
      {playerState.phase === 'votacao' && (
        <div className="cartoon-box col-gap">
          {playerState.voteResult ? (
            <div style={{ textAlign: 'center' }}>
              <h2>{playerState.voteResult.headline}</h2>
              {playerState.voteResult.revealedRole && (
                <p style={{ fontWeight: 800 }}>
                  Cargo revelado: {ROLE_INFO[playerState.voteResult.revealedRole].title}
                </p>
              )}
            </div>
          ) : isGhost ? (
            <p style={{ fontWeight: 700, color: '#a6957a', textAlign: 'center' }}>
              ðŸ‘» Fantasmas nÃ£o votam. Acompanhe na TV!
            </p>
          ) : playerState.myVote ? (
            <p style={{ fontWeight: 800, color: '#e6d5b8', textAlign: 'center' }}>
              âœ“ Seu voto foi registrado no RH! Aguardando os demais...
            </p>
          ) : (
            <>
              <h3>ðŸ—³ï¸ Quem deve ser demitido(a)?</h3>
              <div className="col-gap">
                {playerState.players
                  .filter((p) => p.alive)
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="btn-ghost"
                      style={{ justifyContent: 'flex-start', padding: 12 }}
                      onClick={() => runAction('player:vote', { targetId: p.id })}
                    >
                      <AvatarBadge avatar={p.avatar} size={32} />
                      <span>{p.name}</span>
                    </button>
                  ))}
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => runAction('player:vote', { targetId: 'skip' })}
                >
                  â­ï¸ Pular Voto
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ==================== FIM ==================== */}
      {playerState.phase === 'fim' && (
        <div className="cartoon-box col-gap" style={{ textAlign: 'center' }}>
          <h2>
            {playerState.winner === 'employees'
              ? 'ðŸ† VitÃ³ria dos FuncionÃ¡rios!'
              : 'ðŸ”ª VitÃ³ria dos Assassinos!'}
          </h2>
          <p style={{ fontWeight: 700 }}>{playerState.winReason}</p>
          {playerState.self.isHost && (
            <button
              type="button"
              className="btn-success"
              style={{ padding: 14, fontSize: 17 }}
              onClick={() => runAction('host:playAgain')}
            >
              ðŸ”„ Jogar de Novo
            </button>
          )}
        </div>
      )}

      {/* ==================== MINIGAME MODAL ==================== */}
      {activeMinigameQuest && (
        <MinigameModal
          roomId={activeMinigameQuest.roomId}
          onCancel={() => setActiveMinigameQuest(null)}
          onComplete={() => {
            const qId = activeMinigameQuest.id;
            setActiveMinigameQuest(null);
            runAction('player:completeQuest', { questId: qId });
          }}
        />
      )}

      {/* ==================== PLAY CARD MODAL ==================== */}
      {playingCard && (
        <div className="modal-backdrop">
          <div className="modal-card cartoon-box col-gap">
            <div className="modal-header">
              <h3>ðŸƒ {CARDS_CLIENT[playingCard.type].name}</h3>
              <button type="button" className="btn-ghost" onClick={() => setPlayingCard(null)}>
                Cancelar
              </button>
            </div>

            <div className="row-gap" style={{ alignItems: 'center' }}>
              <CardArtwork type={playingCard.type} width={88} />
              <p style={{ margin: 0, fontSize: 13.5, color: '#b8a68a', fontWeight: 700 }}>
                {CARDS_CLIENT[playingCard.type].description}
              </p>
            </div>

            {playingCard.type !== 'camera_seguranca' && (
              <label>
                <strong>Escolha o colega alvo:</strong>
                <select
                  className="select-field"
                  value={cardTargetPlayer}
                  onChange={(e) => setCardTargetPlayer(e.target.value)}
                  style={{ marginTop: 4 }}
                >
                  {aliveOthers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {playingCard.type === 'em_branco' && (
              <label>
                <strong>Sua pergunta (aparecerÃ¡ na TV):</strong>
                <input
                  className="input-field"
                  value={cardQuestion}
                  onChange={(e) => setCardQuestion(e.target.value)}
                  placeholder="Ex: Onde conseguiu esse pendrive?"
                  maxLength={120}
                  style={{ marginTop: 4 }}
                />
              </label>
            )}

            {playingCard.type === 'verificar_item' && (
              <label>
                <strong>Item a verificar:</strong>
                <select
                  className="select-field"
                  value={cardTargetItem}
                  onChange={(e) => setCardTargetItem(e.target.value as ItemId)}
                  style={{ marginTop: 4 }}
                >
                  {NORMAL_ITEMS_CLIENT.map((id) => (
                    <option key={id} value={id}>
                      {ITEMS_CLIENT[id].name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {playingCard.type === 'camera_seguranca' && (
              <label>
                <strong>CÃ´modo da cÃ¢mera:</strong>
                <select
                  className="select-field"
                  value={cardTargetRoom}
                  onChange={(e) => setCardTargetRoom(e.target.value as RoomId)}
                  style={{ marginTop: 4 }}
                >
                  {ROOM_LIST_CLIENT.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              className="btn-primary"
              onClick={async () => {
                const res = await runAction('player:playCard', {
                  cardId: playingCard.id,
                  targetPlayerId: cardTargetPlayer,
                  targetRoomId: cardTargetRoom,
                  itemId: cardTargetItem,
                  questionText: cardQuestion,
                });
                if (res?.ok) {
                  setPlayingCard(null);
                  setCardQuestion('');
                }
              }}
            >
              Confirmar Carta âœ“
            </button>
          </div>
        </div>
      )}
      {/* Floating Assassin Chat Button (visible in all active match phases for assassins) */}
      {isAssassin &&
        playerState.phase !== 'lobby' &&
        playerState.phase !== 'trailer' &&
        playerState.phase !== 'roles' &&
        playerState.phase !== 'fim' && (
          <button
            type="button"
            className="assassin-chat-fab"
            onClick={() => setShowAssassinChat(true)}
          >
            <MessageSquare size={17} />
            <span>Chat Assassinos</span>
            {playerState.assassinChat.length > seenAssassinMsgs && (
              <span
                className="pill"
                style={{
                  background: '#fde047',
                  color: '#120c0d',
                  borderColor: '#120c0d',
                  padding: '1px 6px',
                  fontSize: 11,
                }}
              >
                +{playerState.assassinChat.length - seenAssassinMsgs}
              </span>
            )}
          </button>
        )}

      {/* ==================== ASSASSIN CHAT MODAL ==================== */}
      {showAssassinChat && isAssassin && (
        <div className="modal-backdrop">
          <div className="modal-card cartoon-box dark col-gap" style={{ borderColor: '#ef4444' }}>
            <div className="modal-header">
              <h3 style={{ color: '#fecaca' }}>ðŸ”ª Chat Secreto dos Assassinos</h3>
              <button type="button" className="btn-ghost" onClick={() => setShowAssassinChat(false)}>
                <X size={16} /> Fechar
              </button>
            </div>
            <div className="dossier-card" style={{ fontSize: 12.5, padding: '8px 10px' }}>
              {playerState.fellowAssassins.length > 0 ? (
                <span>
                  ðŸ¤ Parceiro(s):{' '}
                  <strong>
                    {playerState.fellowAssassins
                      .map((f) => `${f.name}${f.alive ? '' : ' (Demitido)'}`)
                      .join(', ')}
                  </strong>
                </span>
              ) : (
                <span>
                  Canal sigiloso (apenas vocÃª tem acesso neste jogo â€” Ãºtil para planos e registros).
                </span>
              )}
            </div>
            <div
              style={{
                maxHeight: 220,
                minHeight: 120,
                overflowY: 'auto',
                background: '#090708',
                border: '1.5px solid #522529',
                borderRadius: 8,
                padding: 10,
              }}
              className="col-gap"
            >
              {playerState.assassinChat.length === 0 ? (
                <small>Nenhuma mensagem secreta ainda. Combinem a estratÃ©gia!</small>
              ) : (
                playerState.assassinChat.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      fontSize: 13.5,
                      background: m.senderId === playerState.selfId ? 'rgba(185, 28, 28, 0.22)' : '#171112',
                      padding: '6px 9px',
                      borderRadius: 8,
                    }}
                  >
                    <strong style={{ color: '#fca5a5' }}>{m.senderName}:</strong>{' '}
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <form
              className="row-gap"
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                runAction('assassin:chat', { text: chatText });
                setChatText('');
              }}
            >
              <input
                className="input-field"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Digite mensagem secreta..."
                maxLength={140}
              />
              <button type="submit" className="btn-danger">
                Enviar
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== DOSSIER HUB MODAL ==================== */}
      {showDossierHub && (
        <div className="modal-backdrop">
          <div className="modal-card cartoon-box dark col-gap">
            <div className="modal-header">
              <h3>ðŸ“‚ Fichas Criminais da Firma</h3>
              <button type="button" className="btn-ghost" onClick={() => setShowDossierHub(false)}>
                <X size={16} /> Fechar
              </button>
            </div>
            <small>Toque em qualquer ficha para ver o dossiÃª completo e escrever um relatÃ³rio.</small>
            <div className="col-gap">
              {playerState.players.map((p) => (
                <CrimeDossierCard
                  key={p.id}
                  player={p}
                  compact
                  revealedRole={
                    p.id === playerState.selfId
                      ? playerState.role
                      : playerState.revealedRoles?.[p.id] ?? null
                  }
                  reports={playerState.reports}
                  onClick={() => {
                    setShowDossierHub(false);
                    setSelectedDossierId(p.id);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SINGLE DOSSIER & REPORT MODAL ==================== */}
      {selectedDossierId && (
        <DossierDetailModal
          playerState={playerState}
          targetPlayer={playerState.players.find((p) => p.id === selectedDossierId) ?? null}
          reportTag={reportTag}
          setReportTag={setReportTag}
          reportText={reportText}
          setReportText={setReportText}
          onClose={() => setSelectedDossierId(null)}
          onSubmitReport={async (targetId, tag, text) => {
            const res = await runAction('player:addReport', { targetId, tag, text });
            if (res?.ok) {
              setReportText('');
              soundFx.success();
            }
          }}
        />
      )}

      <TutorialModal open={showTutorial} onClose={closeTutorial} />
    </div>
  );
};

const DossierDetailModal: React.FC<{
  playerState: PlayerGameState;
  targetPlayer: PublicPlayer | null;
  reportTag: CaseReportTag;
  setReportTag: (t: CaseReportTag) => void;
  reportText: string;
  setReportText: (v: string) => void;
  onClose: () => void;
  onSubmitReport: (targetId: string, tag: CaseReportTag, text: string) => Promise<void>;
}> = ({
  playerState,
  targetPlayer,
  reportTag,
  setReportTag,
  reportText,
  setReportText,
  onClose,
  onSubmitReport,
}) => {
  if (!targetPlayer) return null;

  const av = AVATAR_LIST.find((a) => a.id === targetPlayer.avatar) ?? AVATAR_LIST[0];
  const targetAlibi = playerState.alibis.find((a) => a.playerId === targetPlayer.id);
  const targetReports = playerState.reports.filter((r) => r.targetId === targetPlayer.id);
  const revealedRole =
    targetPlayer.id === playerState.selfId
      ? playerState.role
      : playerState.revealedRoles?.[targetPlayer.id] ?? null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card cartoon-box dark col-gap" style={{ borderColor: '#e6d5b8' }}>
        <div className="modal-header">
          <h3>ðŸ“‹ Ficha Criminal â€¢ {av.badgeCode}</h3>
          <button type="button" className="btn-ghost" onClick={onClose}>
            <X size={16} /> Fechar
          </button>
        </div>

        <CrimeDossierCard
          player={targetPlayer}
          revealedRole={revealedRole}
          reports={playerState.reports}
          statusSubtext={
            targetAlibi
              ? `Ãšltimo Ã¡libi: ${ROOMS_CLIENT[targetAlibi.roomId].name} â€” â€œ${targetAlibi.actionText}â€`
              : targetPlayer.alive
              ? 'Status: Em investigaÃ§Ã£o'
              : 'Status: Afastado / Demitido'
          }
        />

        <div className="col-gap">
          <strong style={{ fontSize: 13.5 }}>ðŸ“ RelatÃ³rios sobre {targetPlayer.name} ({targetReports.length})</strong>
          {targetReports.length === 0 ? (
            <div className="dossier-card">
              <small>Nenhum relatÃ³rio registrado sobre este suspeito ainda.</small>
            </div>
          ) : (
            <div className="col-gap" style={{ maxHeight: 165, overflowY: 'auto' }}>
              {targetReports.map((r) => {
                const tagMeta = REPORT_TAG_META[r.tag];
                return (
                  <div key={r.id} className="dossier-card" style={{ padding: '7px 10px' }}>
                    <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                      <span
                        className="pill"
                        style={{
                          background: tagMeta.bg,
                          color: tagMeta.color,
                          borderColor: tagMeta.color,
                          fontSize: 11,
                          padding: '1px 6px',
                        }}
                      >
                        {tagMeta.icon} {tagMeta.label}
                      </span>
                      <small>
                        por {r.authorName} (R{r.round})
                      </small>
                    </div>
                    <div style={{ fontSize: 13, marginTop: 4 }}>{r.text}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {playerState.self.alive && (
          <form
            className="col-gap"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reportText.trim()) return;
              await onSubmitReport(targetPlayer.id, reportTag, reportText);
            }}
          >
            <strong style={{ fontSize: 13.5 }}>âœï¸ Escrever Novo RelatÃ³rio (vai para o DossiÃª da TV)</strong>
            <div className="row-wrap" style={{ gap: 6 }}>
              {(Object.keys(REPORT_TAG_META) as CaseReportTag[]).map((k) => {
                const tm = REPORT_TAG_META[k];
                const active = reportTag === k;
                return (
                  <button
                    key={k}
                    type="button"
                    className={active ? 'btn-primary' : 'btn-ghost'}
                    style={{ padding: '4px 8px', fontSize: 11.5 }}
                    onClick={() => setReportTag(k)}
                  >
                    {tm.icon} {tm.label}
                  </button>
                );
              })}
            </div>
            <textarea
              className="input-field"
              rows={2}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              maxLength={160}
              placeholder={`Ex: Vi ${targetPlayer.name} saindo da Sala de TI antes do blackout...`}
            />
            <button type="submit" className="btn-secondary">
              Registrar RelatÃ³rio Oficial âœ“
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

const DetectiveBox: React.FC<{
  playerState: PlayerGameState;
  targetId: string;
  setTargetId: (id: string) => void;
  onInterrogate: (targetId: string) => void;
}> = ({ playerState, targetId, setTargetId, onInterrogate }) => {
  const candidates = playerState.players.filter((p) => p.alive && p.id !== playerState.selfId);
  const effectiveTarget = targetId || candidates[0]?.id || '';

  return (
    <div className="cartoon-box col-gap" style={{ background: '#171410', borderColor: '#e6d5b8' }}>
      <h3>ðŸ” InterrogatÃ³rio do Detetive (1x por partida)</h3>
      {playerState.interrogationResult ? (
        <div style={{ fontSize: 14, fontWeight: 700 }}>
          <div>
            Alvo: <strong>{playerState.interrogationResult.targetName}</strong>
          </div>
          <div style={{ marginTop: 6 }}>
            InventÃ¡rio REAL (sem disfarce):
            {playerState.interrogationResult.realInventory.length === 0 ? (
              ' Vazio'
            ) : (
              <div className="row-wrap" style={{ marginTop: 6 }}>
                {playerState.interrogationResult.realInventory.map((id) => (
                  <span key={id} className="pill">
                    <ItemIcon itemId={id} size={22} />
                    {ITEMS_CLIENT[id].name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : playerState.detectiveUsed ? (
        <p style={{ margin: 0, fontWeight: 700 }}>VocÃª jÃ¡ utilizou o interrogatÃ³rio.</p>
      ) : (
        <div className="row-gap">
          <select
            className="select-field"
            value={effectiveTarget}
            onChange={(e) => setTargetId(e.target.value)}
          >
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary"
            disabled={!effectiveTarget}
            onClick={() => onInterrogate(effectiveTarget)}
          >
            Interrogar
          </button>
        </div>
      )}
    </div>
  );
};
