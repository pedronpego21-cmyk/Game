import React, { useEffect, useState, useRef } from 'react';
import { BookOpen, FileText, Lock, MessageSquare, X } from 'lucide-react';
import {
  AVATAR_LIST,
  AvatarId,
  CardInstance,
  isSingleRoomMode,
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
import { SettingsPanel } from '../components/SettingsPanel';
import { NightAwards } from '../components/NightAwards';
import { MysteryClueBox, MysterySecretBox } from '../components/MysteryBoxes';
import { soundFx } from '../audio/soundFx';

const LAST_ROOM_KEY = 'project_assassin_last_room';
const TUTORIAL_SEEN_KEY = 'rf_tutorial_seen_v1';

interface PhoneScreenProps {
  initialRoomCode?: string;
  onNavigate: (path: string) => void;
}

function shareWhatsApp(text: string): void {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

export const PhoneScreen: React.FC<PhoneScreenProps> = ({ initialRoomCode }) => {
  const [roomCode, setRoomCode] = useState((initialRoomCode || '').toUpperCase());
  const playerRoomRef = useRef<string>('');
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
  const [showSettings, setShowSettings] = useState(false);
  const [ghostTarget, setGhostTarget] = useState<string>('');
  const [ghostRoom, setGhostRoom] = useState<RoomId>('copa');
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
      playerRoomRef.current = st.roomCode;
      if (st.playerToken) {
        savePlayerToken(st.roomCode, st.playerToken);
        try {
          localStorage.setItem(LAST_ROOM_KEY, st.roomCode);
        } catch {
          // ignore
        }
      }
      if (st.currentRoomId && st.phase === 'alibi') {
        setAlibiRoom(st.currentRoomId);
      }
    };
    const onLobbyMeta = (meta: LobbyRoomMeta) => {
      setLobbyMeta(meta);
    };

    socket.on('player:state', onPlayerState);
    socket.on('lobby:meta', onLobbyMeta);

    // Reautentica o jogador no servidor (usado ao abrir a página e a CADA reconexão do socket)
    const reauth = () => {
      let code = playerRoomRef.current || initialRoomCode || '';
      if (!code) {
        try {
          code = localStorage.getItem(LAST_ROOM_KEY) || '';
        } catch {
          code = '';
        }
      }
      code = code.toUpperCase();
      if (!code) return;
      const savedToken = loadPlayerToken(code);
      if (!savedToken) return;
      emitAck<{ ok: boolean; state?: PlayerGameState; error?: string }>('player:reconnect', {
        roomCode: code,
        playerToken: savedToken,
      }).then((res) => {
        if (res?.ok && res.state) {
          setPlayerState(res.state);
        } else if (res && !res.ok) {
          clearPlayerToken(code);
        }
      });
    };

    // Celular bloqueado/app em segundo plano derruba o websocket: ao voltar, reconecta na hora
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.connected) socket.connect();
      else reauth();
    };

    socket.on('connect', reauth);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    window.addEventListener('focus', onVisible);
    if (socket.connected) reauth();

    return () => {
      socket.off('player:state', onPlayerState);
      socket.off('lobby:meta', onLobbyMeta);
      socket.off('connect', reauth);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
      window.removeEventListener('focus', onVisible);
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
      setError('Digite o código da sala que aparece na TV.');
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

  const [attackConfirmId, setAttackConfirmId] = useState<string | null>(null);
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
      <div className="phone-shell picker-shell">
        <div className="cartoon-box col-gap">
          <div className="row-gap" style={{ justifyContent: 'space-between' }}>
            <span className="pill">📱 Dossiê Secreto</span>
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
              <strong>Código da Sala (na TV)</strong>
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
                  <span className="pill blue" style={{ fontSize: 12 }}>
                    {lobbyMeta.playerCount}/16 na sala
                  </span>
                )}
              </div>
              <small style={{ display: 'block', marginTop: 2, marginBottom: 10 }}>
                Personagens escolhidos ficam travados para outros jogadores.
              </small>

              {/* Featured Spotlight Preview of Selected Character */}
              {(() => {
                const sel = AVATAR_LIST.find((a) => a.id === avatar) ?? AVATAR_LIST[0];
                return (
                  <div className="selected-avatar-spotlight" style={{ marginBottom: 14 }}>
                    <div className="spotlight-portrait-wrap">
                      <AvatarBadge avatar={sel.id} fillWidth />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <span className="pill red" style={{ fontSize: 12, padding: '4px 10px' }}>
                        ✓ SELECIONADO • {sel.badgeCode}
                      </span>
                      <div
                        style={{
                          fontSize: 24,
                          fontWeight: 800,
                          color: '#f4e8d1',
                          marginTop: 8,
                          lineHeight: 1.15,
                        }}
                      >
                        {sel.label}
                      </div>
                      <div style={{ fontSize: 15, color: '#e6d5b8', fontWeight: 700, marginTop: 4 }}>
                        Função: {sel.jobTitle}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#b8a68a', marginTop: 6 }}>
                        Sua foto oficial aparecerá em destaque no quadro da TV.
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="avatar-dossier-picker">
                {AVATAR_LIST.map((av) => {
                  const takenBy = takenMap.get(av.id);
                  const isLocked = Boolean(takenBy) && !allTenTaken;
                  const isSelected = avatar === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      disabled={isLocked}
                      className={`avatar-dossier-opt ${isSelected ? 'selected' : ''} ${isLocked ? 'locked' : ''}`}
                      onClick={() => setAvatar(av.id)}
                    >
                      <div className="avatar-card-media">
                        <AvatarBadge avatar={av.id} fillWidth alive={!isLocked} />
                        {isSelected && !isLocked && (
                          <span className="avatar-corner-badge selected">✓ SEU</span>
                        )}
                        {isLocked && (
                          <span className="avatar-corner-badge locked">🔒 EM USO</span>
                        )}
                      </div>
                      <div style={{ minWidth: 0, padding: '2px 2px 0' }}>
                        <div style={{ fontSize: 15, fontWeight: 800, color: '#f4e8d1' }}>
                          {av.badgeCode} • {av.label}
                        </div>
                        <div
                          style={{
                            fontSize: 12.5,
                            color: isLocked ? '#fca5a5' : '#c7b599',
                            marginTop: 2,
                            fontWeight: 700,
                          }}
                        >
                          {isLocked ? `Com ${takenBy}` : av.jobTitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" className="btn-success" style={{ padding: 14, fontSize: 17 }}>
              Bater o Ponto e Entrar ✓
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
          <AvatarBadge avatar={playerState.self.avatar} size={54} alive={playerState.self.alive} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15 }}>
              {playerState.self.name} {playerState.self.isHost && '👑'}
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
                  {isGhost ? '👻 Fantasma' : roleInfo.title}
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
              title="Fichas & Relatórios"
            >
              <FileText size={15} /> Fichas
            </button>
          )}
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '5px 8px', fontSize: 12 }}
            onClick={() => setShowSettings(true)}
            title="Ajustes e acessibilidade"
            aria-label="Ajustes"
          >
            ⚙️
          </button>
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
              ⏱ {secondsLeft}s
            </div>
          )}
        </div>
      </div>

      {toast && <div className="error-inline">{toast}</div>}

      {isGhost && playerState.phase !== 'fim' && (
        <div className="cartoon-box col-gap ghost-panel" style={{ padding: 12 }}>
          <strong>👻 Você foi afastado(a) e virou Fantasma!</strong>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#b8a68a' }}>
            Continue fazendo suas quests para ajudar a firma. Você não fala nem vota, mas pode agir uma vez por rodada:
          </div>
          {['expediente', 'ataque', 'reuniao'].includes(playerState.phase) ? (
            playerState.ghostPowerUsed ? (
              <div style={{ fontWeight: 800, color: '#a5b4fc' }}>✓ Poder usado nesta rodada. Volta na próxima!</div>
            ) : (
              <div className="col-gap">
                {!isSingleRoomMode(playerState.rules.mode) && (
                <label>
                  <strong style={{ fontSize: 13 }}>Cômodo</strong>
                  <select
                    className="select-field"
                    value={ghostRoom}
                    onChange={(e) => setGhostRoom(e.target.value as RoomId)}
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
                {playerState.phase !== 'reuniao' && !isSingleRoomMode(playerState.rules.mode) && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => runAction('player:ghostHaunt', { roomId: ghostRoom })}
                  >
                    🕯️ Assombrar este cômodo
                  </button>
                )}
                <label>
                  <strong style={{ fontSize: 13 }}>Sussurrar para</strong>
                  <select
                    className="select-field"
                    value={ghostTarget}
                    onChange={(e) => setGhostTarget(e.target.value)}
                    style={{ marginTop: 4 }}
                  >
                    <option value="">Escolha um colega vivo…</option>
                    {playerState.players
                      .filter((p) => p.alive)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="ghost-power-grid">
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={!ghostTarget}
                    onClick={() =>
                      runAction('player:ghostWhisper', { targetId: ghostTarget, roomId: ghostRoom, kind: 'suspeita' })
                    }
                  >
                    😨 “Algo estranho aqui…”
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={!ghostTarget}
                    onClick={() =>
                      runAction('player:ghostWhisper', { targetId: ghostTarget, roomId: ghostRoom, kind: 'segura' })
                    }
                  >
                    😌 “Parece segura”
                  </button>
                </div>
                <small>Dica: você pode mentir. Ninguém sabe se o sussurro é verdade.</small>
              </div>
            )
          ) : (
            <div style={{ fontSize: 13, fontWeight: 700, color: '#a5b4fc' }}>
              Seus poderes ficam disponíveis no Expediente, no Ataque e na Reunião.
            </div>
          )}
        </div>
      )}

      {!isGhost && playerState.ghostWhispers.length > 0 && playerState.phase !== 'lobby' && playerState.phase !== 'fim' && (
        <div className="col-gap">
          {playerState.ghostWhispers.slice(-3).map((w) => (
            <div key={w.id} className="whisper-card">
              <small style={{ color: '#a5b4fc' }}>Rodada {w.round}</small>
              <div>{w.text}</div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== LOBBY ==================== */}
      {playerState.phase === 'lobby' && (
        <div className="col-gap">
          <div className="cartoon-box col-gap" style={{ textAlign: 'center' }}>
            <h2>Na Recepção ({playerState.players.length}/16)</h2>
            <p style={{ margin: 0, color: '#b8a68a', fontWeight: 700 }}>
              {playerState.self.isHost
                ? 'Você é o Anfitrião! Ajuste os tempos e regras e inicie quando todos entrarem.'
                : 'Aguardando o Anfitrião iniciar a partida...'}
            </p>
            <button
              type="button"
              className="btn-success"
              style={{ alignSelf: 'center' }}
              onClick={() =>
                shareWhatsApp(
                  `🕵️ Vem jogar Reunião da Firma comigo! Entre na sala ${playerState.roomCode}: ${window.location.origin}/play/${playerState.roomCode}`
                )
              }
            >
              📲 Convidar pelo WhatsApp
            </button>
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
              <h3>⚙️ Regras do Anfitrião</h3>

              <div className="col-gap">
                <strong style={{ fontWeight: 800 }}>Modo de jogo</strong>
                <div className="row-gap" style={{ gap: 8 }}>
                  <button
                    type="button"
                    className={playerState.rules.mode === 'classico' ? 'btn-primary' : 'btn-secondary'}
                    style={{ flex: 1 }}
                    onClick={() => runAction('host:rules', { mode: 'classico' })}
                  >
                    🏢 Clássico
                  </button>
                  <button
                    type="button"
                    className={playerState.rules.mode === 'sala_unica' ? 'btn-primary' : 'btn-secondary'}
                    style={{ flex: 1 }}
                    onClick={() => runAction('host:rules', { mode: 'sala_unica' })}
                  >
                    🔪 Sala Única
                  </button>
                  <button
                    type="button"
                    className={playerState.rules.mode === 'misterio' ? 'btn-primary' : 'btn-secondary'}
                    style={{ flex: 1 }}
                    onClick={() => runAction('host:rules', { mode: 'misterio' })}
                  >
                    🕵️ Mistério
                  </button>
                </div>
                <small style={{ color: '#b8a68a', fontWeight: 700 }}>
                  {playerState.rules.mode === 'misterio'
                    ? 'Estilo "Morto Não Fala": todos são suspeitos e têm um segredo. Após o crime, cada um recebe uma pista privada com 3 suspeitos e a Reunião abre com um interrogatório sorteado.'
                    : playerState.rules.mode === 'sala_unica'
                      ? 'Sem quests: todos no mesmo escritório. O assassino elimina quando quiser. Cartas Questionar e Silenciar.'
                      : 'Cômodos, itens, quests, detetive e médico.'}
                </small>
              </div>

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
                  🤖 Completar com Bots (6)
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
                🚀 Iniciar Partida ({playerState.players.length}/6+ jogadores)
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== TRAILER ==================== */}
      {playerState.phase === 'trailer' && (
        <div className="cartoon-box dark col-gap" style={{ textAlign: 'center', padding: 28 }}>
          <div style={{ fontSize: 44 }}>🎬📺</div>
          <h2>OLHEM PARA A TV!</h2>
          <p style={{ color: '#b8a68a', fontWeight: 700, margin: 0 }}>
            O trailer de abertura está passando no telão. Logo após, seu papel secreto será revelado aqui.
          </p>
          {playerState.self.isHost && (
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: 8 }}
              onClick={() => runAction('host:skipTrailer')}
            >
              ⏭️ Pular Trailer
            </button>
          )}
        </div>
      )}

      {/* ==================== ROLES REVEAL ==================== */}
      {playerState.phase === 'roles' && roleInfo && (
        <div
          className="cartoon-box col-gap role-reveal"
          style={{
            background: roleInfo.bg,
            borderColor: roleInfo.color,
            textAlign: 'center',
            ['--role-glow' as string]: `${roleInfo.color}88`,
          }}
        >
          <span className="pill dark" style={{ alignSelf: 'center' }}>
            CONFIDENCIAL — NÃO MOSTRE A NINGUÉM
          </span>
          <h2 style={{ fontSize: 32, color: roleInfo.color }}>{roleInfo.title}</h2>
          <strong>{roleInfo.subtitle}</strong>
          <p style={{ fontWeight: 700, lineHeight: 1.4 }}>{roleInfo.instructions}</p>
          {isAssassin && playerState.fellowAssassins.length > 0 && (
            <div className="cartoon-box" style={{ background: '#260b0e', borderColor: '#ef4444' }}>
              <strong>🤝 Parceiro(a) Assassino(a):</strong>
              <div>{playerState.fellowAssassins.map((f) => f.name).join(', ')}</div>
            </div>
          )}
          {playerState.mySecret && <MysterySecretBox secret={playerState.mySecret} />}
        </div>
      )}

      {/* ==================== EXPEDIENTE ==================== */}
      {playerState.phase === 'expediente' && isSingleRoomMode(playerState.rules.mode) && (
        <div className="col-gap">
          <div className="cartoon-box col-gap" style={{ textAlign: 'center' }}>
            <h2>🏢 Todos no Escritório</h2>
            <p style={{ margin: 0, fontWeight: 700, color: '#b8a68a' }}>
              {isGhost
                ? 'Você é um fantasma. Observe e sussurre dicas aos vivos.'
                : isAssassin
                  ? 'Elimine quem quiser, quando quiser. Mas cuidado: o corpo será encontrado na hora.'
                  : 'Observe, converse e descubra quem é o assassino. Ele pode atacar a qualquer momento!'}
            </p>
          </div>

          {isAssassin && !isGhost && (
            <div className="cartoon-box col-gap" style={{ borderColor: '#ef4444' }}>
              <h3 style={{ color: '#ef4444' }}>🔪 Escolha sua vítima</h3>
              {playerState.attackUsedThisRound ? (
                <p style={{ fontWeight: 700, margin: 0 }}>✓ Eliminação já realizada nesta rodada.</p>
              ) : (
                aliveOthers
                  .filter((p) => !playerState.fellowAssassins.some((f) => f.id === p.id))
                  .map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="btn-danger"
                      style={{ justifyContent: 'flex-start', padding: '10px 14px', gap: 12 }}
                      onClick={() => {
                        // Confirmação em dois toques (window.confirm é bloqueado em alguns navegadores de celular)
                        if (attackConfirmId === p.id) {
                          setAttackConfirmId(null);
                          runAction('assassin:attack', { targetId: p.id });
                        } else {
                          setAttackConfirmId(p.id);
                        }
                      }}
                    >
                      <AvatarBadge avatar={p.avatar} size={50} />
                      <span style={{ fontSize: 16 }}>
                        {attackConfirmId === p.id ? `⚠️ Toque de novo para eliminar ${p.name}` : `🔪 Eliminar ${p.name}`}
                      </span>
                    </button>
                  ))
              )}
            </div>
          )}

          {!isGhost && (
            <div className="cartoon-box col-gap">
              <h3>🃏 Suas Cartas ({playerState.cards.length}/2)</h3>
              {playerState.cards.length === 0 ? (
                <p style={{ color: '#a6957a', fontWeight: 700, margin: 0 }}>Sem cartas no momento (ganha 1 por rodada).</p>
              ) : (
                playerState.cards.map((c) => {
                  const def = CARDS_CLIENT[c.type];
                  return (
                    <div key={c.id} className="cartoon-box" style={{ background: '#191311', borderColor: '#73634b', padding: 12 }}>
                      <div className="row-gap" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                        <div className="row-gap" style={{ alignItems: 'center' }}>
                          <CardArtwork type={c.type} width={92} />
                          <div>
                            <strong style={{ fontSize: 16.5 }}>{def.name}</strong>
                            <div style={{ fontSize: 13, color: '#b8a68a', fontWeight: 700, marginTop: 4 }}>{def.description}</div>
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

          <div className="cartoon-box col-gap">
            <h3>👥 Na sala ({playerState.players.filter((p) => p.alive).length} vivos)</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
              {playerState.players
                .filter((p) => p.alive)
                .map((p) => (
                  <div key={p.id} style={{ textAlign: 'center', width: 84 }}>
                    <AvatarBadge avatar={p.avatar} fillWidth />
                    <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4, wordBreak: 'break-word' }}>
                      {p.id === playerState.selfId ? 'Você' : p.name}
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {!isGhost && (
            <button type="button" className="btn-secondary" disabled={playerState.self.readyForPhase} onClick={() => runAction('player:readyExpediente')}>
              {playerState.self.readyForPhase ? '✓ Aguardando os outros…' : '✓ Terminei, pode encerrar a rodada'}
            </button>
          )}
        </div>
      )}

      {playerState.phase === 'expediente' && !isSingleRoomMode(playerState.rules.mode) && (
        <div className="col-gap">
          <div className="tab-bar">
            <button
              type="button"
              className={`tab-btn ${tab === 'mapa' ? 'active' : ''}`}
              onClick={() => setTab('mapa')}
            >
              🗺️ Mapa & Quests
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'mochila' ? 'active' : ''}`}
              onClick={() => setTab('mochila')}
            >
              🎒 Itens ({playerState.inventory.length}/3)
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'fichas' ? 'active' : ''}`}
              onClick={() => setTab('fichas')}
            >
              📂 Fichas ({playerState.reports.length})
            </button>
          </div>

          {tab === 'mapa' && (
            <div className="col-gap">
              <div className="cartoon-box col-gap" style={{ padding: 10 }}>
                <strong style={{ fontSize: 14 }}>Toque em um cômodo para entrar:</strong>
                <OfficeMapSvg
                  compact
                  selectedRoomId={playerState.currentRoomId}
                  onSelectRoom={(rid) => runAction('player:selectRoom', { roomId: rid })}
                  inventory={playerState.inventory}
                  isAssassin={isAssassin}
                  isGhost={isGhost}
                  blackoutActive={playerState.blackoutActive}
                  occupants={
                    playerState.currentRoomId
                      ? {
                          [playerState.currentRoomId]: [
                            ...(isGhost
                              ? []
                              : [
                                  {
                                    id: playerState.self.id,
                                    name: 'Você',
                                    avatar: playerState.self.avatar,
                                    isSelf: true,
                                  },
                                ]),
                            ...(isGhost ? [] : playerState.playersInCurrentRoom),
                          ],
                        }
                      : undefined
                  }
                />
              </div>

              {currentRoom && (
                <div className="cartoon-box col-gap">
                  <div className="row-gap" style={{ justifyContent: 'space-between' }}>
                    <h3>📍 {currentRoom.name}</h3>
                  </div>
                  {!isGhost && (
                    <div
                      style={{
                        background: 'linear-gradient(180deg, #2a1011, #160a0b)',
                        border: '2px solid #dc2626',
                        borderRadius: 12,
                        padding: 12,
                        boxShadow: '0 0 18px rgba(220,38,38,0.35)',
                      }}
                    >
                      <strong style={{ fontSize: 15, color: '#fecaca' }}>
                        {playerState.playersInCurrentRoom.length > 0
                          ? '👥 Quem está aqui com você'
                          : '🚪 Você está sozinho aqui'}
                      </strong>
                      {playerState.playersInCurrentRoom.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 10, justifyContent: 'center' }}>
                          {playerState.playersInCurrentRoom.map((p) => (
                            <div key={p.id} style={{ textAlign: 'center', width: 110 }}>
                              <AvatarBadge avatar={p.avatar} fillWidth />
                              <div style={{ fontSize: 17, fontWeight: 700, marginTop: 6, color: '#f4e8d1', wordBreak: 'break-word', lineHeight: 1.15 }}>
                                {p.name}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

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
                              {q.isFake ? '🎭 Quest Falsa: ' : '✅ Quest: '}
                              {q.title}
                            </strong>
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b8a68a' }}>
                              {q.minigameTitle}
                              {q.requiredItem && !isAssassin && !isGhost
                                ? ` • Exige: ${ITEMS_CLIENT[q.requiredItem].name}`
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
                      <strong style={{ fontSize: 13 }}>Itens neste cômodo:</strong>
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
                              style={{ fontSize: 14, padding: '8px 12px' }}
                              onClick={() => runAction('player:pickupItem', { itemId })}
                            >
                              <ItemIcon itemId={itemId} size={36} />
                              <span>{has ? `✓ ${def.name}` : `+ ${def.name}`}</span>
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
                  {isAssassin ? '🎭 Suas Quests Falsas (Fingimento)' : '📋 Suas Quests Ativas'}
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
                          {q.requiredItem ? ` • Item: ${ITEMS_CLIENT[q.requiredItem].name}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ fontSize: 12, padding: '6px 10px' }}
                        onClick={() => runAction('player:selectRoom', { roomId: q.roomId })}
                      >
                        Ir lá
                      </button>
                    </div>
                  ))}
              </div>

              {/* Doctor Protect */}
              {playerState.role === 'doctor' && !isGhost && (
                <div className="cartoon-box col-gap" style={{ background: '#161310', borderColor: '#e6d5b8' }}>
                  <h3>🩺 Proteção Médica da Rodada</h3>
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
                            style={{ padding: '8px 12px' }}
                            onClick={() => runAction('doctor:protect', { targetId: p.id })}
                          >
                            <AvatarBadge avatar={p.avatar} size={38} />
                            <span>
                              {selected ? '🛡️ ' : ''}
                              {p.name}
                              {p.id === playerState.selfId ? ' (Você)' : ''}
                            </span>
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
                    ? '✓ Pronto! Aguardando colegas...'
                    : '✓ Terminei minhas ações no Expediente'}
                </button>
              )}
            </div>
          )}

          {tab === 'mochila' && (
            <div className="col-gap">
              <div className="cartoon-box col-gap">
                <h3>🎒 Seu Inventário ({playerState.inventory.length}/3)</h3>
                {playerState.inventory.length === 0 ? (
                  <p style={{ color: '#a6957a', fontWeight: 700, margin: 0 }}>
                    Mochila vazia. Entre nos cômodos para pegar chaves e itens.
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
                          <ItemIcon itemId={id} size={54} />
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
                  <h3>🔪 Recursos do Assassino</h3>
                  {playerState.inventory.includes('disjuntor') && !playerState.disjuntorUsed && (
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => runAction('assassin:useDisjuntor')}
                    >
                      ⚡ Acionar Disjuntor (Apagar Luzes & Anular Testemunhas)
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
                          ? '✓ Crachá Clonado ARMADO (falsifica próxima verificação)'
                          : '🪪 Armar Crachá Clonado'}
                      </button>
                    )}

                  <div>
                    <strong style={{ fontSize: 13 }}>🎭 Blefe de Itens (o que você diz ter):</strong>
                    <div className="row-wrap" style={{ marginTop: 6 }}>
                      {NORMAL_ITEMS_CLIENT.map((itemId) => {
                        const active = playerState.bluffDeclaredItems.includes(itemId);
                        return (
                            <button
                              key={itemId}
                              type="button"
                              className={active ? 'btn-primary' : 'btn-ghost'}
                              style={{ fontSize: 12.5, padding: '6px 10px' }}
                              onClick={() => {
                                const next = active
                                  ? playerState.bluffDeclaredItems.filter((x) => x !== itemId)
                                  : [...playerState.bluffDeclaredItems, itemId].slice(0, 3);
                                runAction('assassin:setBluff', { items: next });
                              }}
                            >
                              <ItemIcon itemId={itemId} size={28} />
                              <span>{ITEMS_CLIENT[itemId].name}</span>
                            </button>
                        );
                      })}
                    </div>
                  </div>

                  {playerState.fellowAssassins.length > 0 && (
                    <div className="col-gap" style={{ marginTop: 6 }}>
                      <strong style={{ fontSize: 13 }}>💬 Chat Secreto dos Assassinos</strong>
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
                <h3>📂 Fichas Criminais da Firma</h3>
                <small>Toque em qualquer ficha para ver detalhes e escrever relatórios.</small>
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
                <h3>📝 Anotações Secretas (Só você vê)</h3>
                <textarea
                  className="input-field"
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Anote suspeitos, álibis e contradições..."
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
              <h2 style={{ color: '#ef4444' }}>🔪 Hora do Ataque</h2>
              {playerState.attackUsedThisRound ? (
                <p style={{ fontWeight: 700 }}>
                  ✓ Ataque desta rodada já foi confirmado! Aguarde o Plantão.
                </p>
              ) : !playerState.currentRoomId ? (
                <p style={{ fontWeight: 700 }}>Você não escolheu um cômodo nesta rodada.</p>
              ) : (
                <>
                  <p style={{ fontWeight: 700 }}>
                    Colegas em <strong>{ROOMS_CLIENT[playerState.currentRoomId].name}</strong>:
                  </p>
                  {playerState.playersInCurrentRoom.filter(
                    (p) => !playerState.fellowAssassins.some((f) => f.id === p.id)
                  ).length === 0 ? (
                    <p style={{ color: '#a6957a', fontWeight: 700 }}>
                      Ninguém vulnerável nesse cômodo agora.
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
                            style={{ justifyContent: 'flex-start', padding: '10px 14px', gap: 12 }}
                            onClick={() => runAction('assassin:attack', { targetId: p.id })}
                          >
                            <AvatarBadge avatar={p.avatar} size={50} />
                            <span style={{ fontSize: 16 }}>🔪 Eliminar {p.name}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              <div style={{ fontSize: 44 }}>🌙</div>
              <h2>Fim do Expediente</h2>
              <p style={{ color: '#b8a68a', fontWeight: 700 }}>
                Olhe apenas para sua tela até o Plantão de Notícias começar...
              </p>
            </>
          )}
        </div>
      )}

      {/* ==================== PLANTÃO ==================== */}
      {playerState.phase === 'plantao' && (
        <div className="col-gap">
          {playerState.plantao && (
            <div className="cartoon-box col-gap">
              <span className="pill red">📺 PLANTÃO DA FIRMA</span>
              <h2>{playerState.plantao.headline}</h2>
              <p style={{ margin: 0, fontWeight: 700, color: '#b8a68a' }}>
                {playerState.plantao.subheadline}
              </p>
            </div>
          )}

          {playerState.witnessClue && playerState.rules.mode === 'misterio' && (
            <MysteryClueBox clue={playerState.witnessClue} isAssassin={playerState.role === 'assassin'} />
          )}

          {playerState.witnessClue && playerState.rules.mode !== 'misterio' && (
            <div className="cartoon-box col-gap" style={{ background: '#261d12', borderColor: '#e6d5b8' }}>
              <h3>🕵️ PISTA DE TESTEMUNHA (SECRETA)</h3>
              <p style={{ margin: 0, fontWeight: 700 }}>
                Você estava em <strong>{ROOMS_CLIENT[playerState.witnessClue.roomId].name}</strong> na hora do ataque! Um destes dois colegas é o assassino:
              </p>
              <div className="grid-2">
                {playerState.witnessClue.suspects.map((s) => (
                  <div
                    key={s.id}
                    className="cartoon-box row-gap"
                    style={{ padding: 10, background: '#110d0e', borderColor: '#dc2626' }}
                  >
                    <AvatarBadge avatar={s.avatar} size={56} />
                    <strong style={{ fontSize: 15.5 }}>{s.name}</strong>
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
          <h3>📝 Seu Álibi para a TV</h3>
          {isGhost ? (
            <p style={{ fontWeight: 700, color: '#a6957a' }}>Fantasmas não declaram álibi.</p>
          ) : playerState.self.hasSubmittedAlibi ? (
            <p style={{ fontWeight: 800, color: '#e6d5b8' }}>
              ✓ Álibi enviado! Aguardando os colegas...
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
                <strong>Onde você diz que estava?</strong>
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
                Publicar Álibi no Telão
              </button>
            </form>
          )}
        </div>
      )}

      {/* ==================== REUNIÃO ==================== */}
      {playerState.phase === 'reuniao' && (
        <div className="col-gap">
          {playerState.rules.mode === 'misterio' && playerState.witnessClue && (
            <MysteryClueBox clue={playerState.witnessClue} isAssassin={playerState.role === 'assassin'} />
          )}
          {playerState.mySecret && !isGhost && <MysterySecretBox secret={playerState.mySecret} />}
          {/* Hand of Cards */}
          {!isGhost && (
            <div className="cartoon-box col-gap">
              <h3>🃏 Suas Cartas ({playerState.cards.length}/2)</h3>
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
                          <CardArtwork type={c.type} width={92} />
                          <div>
                            <strong style={{ fontSize: 16.5 }}>{def.name}</strong>
                            <div style={{ fontSize: 13, color: '#b8a68a', fontWeight: 700, marginTop: 4 }}>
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
              <h3>🔎 Verificações Sigilosas (Só você vê)</h3>
              {playerState.verifyResults.map((vr, i) => (
                <div key={`${vr.cardId}_${i}`} style={{ fontSize: 14, fontWeight: 700 }}>
                  • <strong>{vr.targetName}</strong>{' '}
                  {vr.hasItem ? '✅ TEM' : '❌ NÃO TEM'}{' '}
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
                  ? '✓ Votou para Encerrar Reunião'
                  : '⏭️ Votar para Encerrar Reunião'}
              </button>

              {playerState.self.isHost && (
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={playerState.meetingExtensionsUsed >= playerState.maxMeetingExtensions}
                  onClick={() => runAction('host:extendMeeting')}
                >
                  ⏱️ +2 min na Reunião ({playerState.meetingExtensionsUsed}/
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
              <FileText size={16} /> Abrir Fichas Criminais & Escrever Relatórios ({playerState.reports.length})
            </button>
            <strong>📝 Anotações Secretas Rápidas</strong>
            <textarea
              className="input-field"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anotações da discussão (só você vê)..."
            />
          </div>
        </div>
      )}

      {/* ==================== VOTAÇÃO ==================== */}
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
              👻 Fantasmas não votam. Acompanhe na TV!
            </p>
          ) : playerState.myVote ? (
            <p style={{ fontWeight: 800, color: '#e6d5b8', textAlign: 'center' }}>
              ✓ Seu voto foi registrado no RH! Aguardando os demais...
            </p>
          ) : (
            <>
              <h3>🗳️ Quem deve ser demitido(a)?</h3>
              <div className="col-gap">
                {playerState.players
                  .filter((p) => p.alive)
                  .map((p) => {
                    const avMeta = AVATAR_LIST.find((a) => a.id === p.avatar);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="btn-ghost"
                        style={{ justifyContent: 'flex-start', padding: '10px 12px', gap: 14, textAlign: 'left' }}
                        onClick={() => runAction('player:vote', { targetId: p.id })}
                      >
                        <AvatarBadge avatar={p.avatar} size={58} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 16.5, fontWeight: 800, color: '#f4e8d1' }}>
                            {p.name}
                          </div>
                          {avMeta && (
                            <div style={{ fontSize: 12, color: '#b8a68a', marginTop: 2 }}>
                              {avMeta.badgeCode} • {avMeta.jobTitle}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: 12, fontSize: 16 }}
                  onClick={() => runAction('player:vote', { targetId: 'skip' })}
                >
                  ⏭️ Pular Voto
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
              ? '🏆 Vitória dos Funcionários!'
              : '🔪 Vitória dos Assassinos!'}
          </h2>
          <p style={{ fontWeight: 700 }}>{playerState.winReason}</p>
          {playerState.nightAwards.length > 0 && (
            <div className="col-gap" style={{ textAlign: 'left' }}>
              <h3 style={{ textAlign: 'center' }}>🏅 Prêmios da Noite</h3>
              <NightAwards awards={playerState.nightAwards} />
            </div>
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              shareWhatsApp(
                `${playerState.winner === 'employees' ? '🏆 Os funcionários venceram' : '🔪 Os assassinos dominaram a firma'} na Reunião da Firma!` +
                  (playerState.nightAwards.length
                    ? '\n' + playerState.nightAwards.map((a) => `${a.emoji} ${a.title}: ${a.playerName} (${a.detail})`).join('\n')
                    : '') +
                  `\nBora jogar? ${window.location.origin}`
              )
            }
          >
            📲 Compartilhar no WhatsApp
          </button>
          {playerState.self.isHost && (
            <button
              type="button"
              className="btn-success"
              style={{ padding: 14, fontSize: 17 }}
              onClick={() => runAction('host:playAgain')}
            >
              🔄 Jogar de Novo
            </button>
          )}
        </div>
      )}

      <SettingsPanel open={showSettings} onClose={() => setShowSettings(false)} />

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
              <h3>🃏 {CARDS_CLIENT[playingCard.type].name}</h3>
              <button type="button" className="btn-ghost" onClick={() => setPlayingCard(null)}>
                Cancelar
              </button>
            </div>

            <div className="row-gap" style={{ alignItems: 'center' }}>
              <CardArtwork type={playingCard.type} width={108} />
              <p style={{ margin: 0, fontSize: 14, color: '#b8a68a', fontWeight: 700 }}>
                {CARDS_CLIENT[playingCard.type].description}
              </p>
            </div>

            {playingCard.type !== 'camera_seguranca' && (
              <label>
                <strong>Escolha o colega alvo:</strong>
                <div className="row-gap" style={{ marginTop: 6 }}>
                  {(() => {
                    const targetObj = aliveOthers.find((p) => p.id === cardTargetPlayer) ?? aliveOthers[0];
                    return targetObj ? <AvatarBadge avatar={targetObj.avatar} size={46} /> : null;
                  })()}
                  <select
                    className="select-field"
                    value={cardTargetPlayer}
                    onChange={(e) => setCardTargetPlayer(e.target.value)}
                  >
                    {aliveOthers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            )}

            {playingCard.type === 'em_branco' && (
              <label>
                <strong>Sua pergunta (aparecerá na TV):</strong>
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
                <div className="row-gap" style={{ marginTop: 6 }}>
                  <ItemIcon itemId={cardTargetItem} size={42} />
                  <select
                    className="select-field"
                    value={cardTargetItem}
                    onChange={(e) => setCardTargetItem(e.target.value as ItemId)}
                  >
                    {NORMAL_ITEMS_CLIENT.map((id) => (
                      <option key={id} value={id}>
                        {ITEMS_CLIENT[id].name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            )}

            {playingCard.type === 'camera_seguranca' && (
              <label>
                <strong>Cômodo da câmera:</strong>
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
              Confirmar Carta ✓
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
              <h3 style={{ color: '#fecaca' }}>🔪 Chat Secreto dos Assassinos</h3>
              <button type="button" className="btn-ghost" onClick={() => setShowAssassinChat(false)}>
                <X size={16} /> Fechar
              </button>
            </div>
            <div className="dossier-card" style={{ fontSize: 12.5, padding: '8px 10px' }}>
              {playerState.fellowAssassins.length > 0 ? (
                <span>
                  🤝 Parceiro(s):{' '}
                  <strong>
                    {playerState.fellowAssassins
                      .map((f) => `${f.name}${f.alive ? '' : ' (Demitido)'}`)
                      .join(', ')}
                  </strong>
                </span>
              ) : (
                <span>
                  Canal sigiloso (apenas você tem acesso neste jogo — útil para planos e registros).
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
                <small>Nenhuma mensagem secreta ainda. Combinem a estratégia!</small>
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
              <h3>📂 Fichas Criminais da Firma</h3>
              <button type="button" className="btn-ghost" onClick={() => setShowDossierHub(false)}>
                <X size={16} /> Fechar
              </button>
            </div>
            <small>Toque em qualquer ficha para ver o dossiê completo e escrever um relatório.</small>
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
          <h3>📋 Ficha Criminal • {av.badgeCode}</h3>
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
              ? `Último álibi: ${ROOMS_CLIENT[targetAlibi.roomId].name} — “${targetAlibi.actionText}”`
              : targetPlayer.alive
              ? 'Status: Em investigação'
              : 'Status: Afastado / Demitido'
          }
        />

        <div className="col-gap">
          <strong style={{ fontSize: 13.5 }}>📁 Relatórios sobre {targetPlayer.name} ({targetReports.length})</strong>
          {targetReports.length === 0 ? (
            <div className="dossier-card">
              <small>Nenhum relatório registrado sobre este suspeito ainda.</small>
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
            <strong style={{ fontSize: 13.5 }}>✍️ Escrever Novo Relatório (vai para o Dossiê da TV)</strong>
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
              Registrar Relatório Oficial ✓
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
      <h3>🔍 Interrogatório do Detetive (1x por partida)</h3>
      {playerState.interrogationResult ? (
        <div style={{ fontSize: 14, fontWeight: 700 }}>
          <div>
            Alvo: <strong>{playerState.interrogationResult.targetName}</strong>
          </div>
          <div style={{ marginTop: 6 }}>
            Inventário REAL (sem disfarce):
            {playerState.interrogationResult.realInventory.length === 0 ? (
              ' Vazio'
            ) : (
              <div className="row-wrap" style={{ marginTop: 6 }}>
                {playerState.interrogationResult.realInventory.map((id) => (
                  <span key={id} className="pill">
                    <ItemIcon itemId={id} size={30} />
                    {ITEMS_CLIENT[id].name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : playerState.detectiveUsed ? (
        <p style={{ margin: 0, fontWeight: 700 }}>Você já utilizou o interrogatório.</p>
      ) : (
        <div className="row-gap">
          {(() => {
            const selCandidate = candidates.find((c) => c.id === effectiveTarget);
            return selCandidate ? <AvatarBadge avatar={selCandidate.avatar} size={46} /> : null;
          })()}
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
