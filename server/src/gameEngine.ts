import crypto from 'crypto';
import type {
  AlibiEntry,
  AssassinChatMessage,
  AvatarId,
  CardInstance,
  CardType,
  CaseReport,
  CaseReportTag,
  GameRules,
  GhostWhisper,
  GhostWhisperKind,
  InterrogationResult,
  ItemId,
  LobbyRoomMeta,
  NightAward,
  Phase,
  PlantaoReport,
  PlayerGameState,
  PublicCardEvent,
  PublicPlayer,
  QuestTask,
  Role,
  RoomId,
  TvGameState,
  VerifyItemResult,
  VoteRevealEntry,
  VoteResult,
  WitnessClue,
} from '../../shared/types.js';
import {
  AVATAR_IDS,
  CARD_POOL,
  CORPORATE_EUPHEMISMS,
  DEFAULT_RULES,
  MYSTERY_NARRATOR_LINES,
  MYSTERY_QUESTIONS,
  MYSTERY_SECRETS,
  SINGLE_ROOM_CARD_POOL,
  getRoleDistribution,
  ITEMS,
  ROOM_LIST,
  ROOMS,
} from './gameData.js';

interface InternalPlayer {
  id: string;
  token: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  isBot: boolean;
  role: Role | null;
  currentRoomId: RoomId | null;
  currentAction: string | null;
  inventory: ItemId[];
  bluffDeclaredItems: ItemId[];
  clonedBadgeArmed: boolean;
  clonedBadgeUsed: boolean;
  disjuntorUsed: boolean;
  quests: QuestTask[];
  /** Modo Mistério: segredo pessoal (só o dono vê) */
  secret: string | null;
  cards: CardInstance[];
  readyForPhase: boolean;
  wantsEndMeeting: boolean;
  alibiSubmitted: { roomId: RoomId; actionText: string } | null;
  vote: string | 'skip' | null;
  verifyResults: VerifyItemResult[];
  questsCompleted: number;
}

interface PendingAttack {
  attackerId: string;
  targetId: string;
  roomId: RoomId;
}

const BOT_PROFILES: { name: string; avatar: AvatarId }[] = [
  { name: 'Beto do Café', avatar: 'avatar_1' },
  { name: 'Cláudia RH', avatar: 'avatar_4' },
  { name: 'Lucas TI', avatar: 'avatar_7' },
  { name: 'Dona Márcia', avatar: 'avatar_5' },
  { name: 'Júnior Estágio', avatar: 'avatar_2' },
  { name: 'Sérgio Contas', avatar: 'avatar_9' },
  { name: 'Patrícia Vendas', avatar: 'avatar_6' },
  { name: 'Renato Auditor', avatar: 'avatar_10' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

export class GameRoom {
  public readonly roomCode: string;
  private joinUrlBase: string;
  public phase: Phase = 'lobby';
  public round = 0;
  public rules: GameRules = { ...DEFAULT_RULES };
  public players: InternalPlayer[] = [];
  public phaseEndsAt: number | null = null;
  public phaseDurationSeconds = 0;
  // --- Fantasmas, histórico e estatísticas da noite ---
  private ghostPowerRound: Record<string, number> = {};
  private ghostWhispers: Record<string, GhostWhisper[]> = {};
  private hauntedRooms: RoomId[] = [];
  private voteHistory: VoteResult[] = [];
  private killLog: { attackerId: string; victimId: string; round: number }[] = [];
  private doctorSaves: Record<string, number> = {};
  private matchId: string | null = null;
  private matchStartedAt: number | null = null;

  public questProgress = 0;
  public questGoal = 0;

  public blackoutThisRound = false;
  public attackUsedThisRound = false;
  public pendingAttack: PendingAttack | null = null;
  public roomVisitorsThisRound: Record<RoomId, Set<string>> = {
    recepcao: new Set(),
    copa: new Set(),
    ti: new Set(),
    rh: new Set(),
    arquivo: new Set(),
    almoxarifado: new Set(),
    diretoria: new Set(),
    reuniao: new Set(),
  };

  public doctorProtectedId: string | null = null;
  public doctorLastProtectedId: string | null = null;
  public doctorSelfProtectUsed = false;

  public detectiveUsed = false;
  public interrogationResult: InterrogationResult | null = null;
  public interrogationAnnouncedRound: number | null = null;

  public witnessClues: Record<string, WitnessClue> = {};
  public assassinChat: AssassinChatMessage[] = [];
  public reports: CaseReport[] = [];
  public plantao: PlantaoReport | null = null;
  public alibis: AlibiEntry[] = [];
  public cardEvents: PublicCardEvent[] = [];
  public meetingExtensionsUsed = 0;
  public readonly maxMeetingExtensions = 2;
  public activeChallengeTimer: {
    label: string;
    targetName: string;
    endsAt: number;
    kind: 'questionar' | 'silencio';
  } | null = null;

  public voteResult: VoteResult | null = null;
  public winner: 'employees' | 'assassins' | null = null;
  public winReason: string | null = null;

  private phaseTimeout: NodeJS.Timeout | null = null;
  private onUpdate: () => void;

  constructor(roomCode: string, joinUrlBase: string, onUpdate: () => void) {
    this.roomCode = roomCode;
    this.joinUrlBase = joinUrlBase;
    this.onUpdate = onUpdate;
  }

  public setJoinUrlBase(url: string): void {
    this.joinUrlBase = url;
  }

  public destroy(): void {
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.phaseTimeout) {
      clearTimeout(this.phaseTimeout);
      this.phaseTimeout = null;
    }
  }

  private scheduleTransition(seconds: number, callback: () => void): void {
    this.clearTimer();
    this.phaseDurationSeconds = seconds;
    this.phaseEndsAt = Date.now() + seconds * 1000;
    this.phaseTimeout = setTimeout(() => {
      this.phaseTimeout = null;
      callback();
    }, seconds * 1000);
  }

  private emit(): void {
    this.onUpdate();
  }

  private getPlayer(playerId: string): InternalPlayer | undefined {
    return this.players.find((p) => p.id === playerId);
  }

  private alivePlayers(): InternalPlayer[] {
    return this.players.filter((p) => p.alive);
  }

  private aliveAssassins(): InternalPlayer[] {
    return this.players.filter((p) => p.alive && p.role === 'assassin');
  }

  private aliveNonAssassins(): InternalPlayer[] {
    return this.players.filter((p) => p.alive && p.role !== 'assassin');
  }

  public joinPlayer(
    name: string,
    avatar: AvatarId,
    existingToken?: string
  ): { ok: true; playerId: string; playerToken: string } | { ok: false; error: string } {
    if (existingToken) {
      const existing = this.players.find((p) => p.token === existingToken);
      if (existing) {
        existing.connected = true;
        this.emit();
        return { ok: true, playerId: existing.id, playerToken: existing.token };
      }
    }

    if (this.phase !== 'lobby') {
      return { ok: false, error: 'A partida já começou! Peça para entrar na próxima rodada.' };
    }
    if (this.players.length >= 16) {
      return { ok: false, error: 'Sala lotada (máximo de 16 jogadores).' };
    }

    const cleanName = name.trim().slice(0, 20);
    if (!cleanName) {
      return { ok: false, error: 'Digite seu nome para entrar na firma.' };
    }
    if (this.players.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
      return { ok: false, error: 'Já existe um colega com esse nome na sala.' };
    }

    const takenAvatars = new Set(this.players.map((p) => p.avatar));
    if (takenAvatars.size < AVATAR_IDS.length && takenAvatars.has(avatar)) {
      return { ok: false, error: 'Este personagem já foi escolhido por outro jogador! Selecione outro.' };
    }

    const isHost = !this.players.some((p) => p.isHost);
    const player: InternalPlayer = {
      id: randomId('pl'),
      token: randomId('tok'),
      name: cleanName,
      avatar,
      isHost,
      alive: true,
      connected: true,
      isBot: false,
      role: null,
      currentRoomId: null,
      currentAction: null,
      inventory: [],
      bluffDeclaredItems: [],
      clonedBadgeArmed: false,
      clonedBadgeUsed: false,
      disjuntorUsed: false,
      quests: [],
      secret: null,
      cards: [],
      readyForPhase: false,
      wantsEndMeeting: false,
      alibiSubmitted: null,
      vote: null,
      verifyResults: [],
      questsCompleted: 0,
    };
    this.players.push(player);
    this.emit();
    return { ok: true, playerId: player.id, playerToken: player.token };
  }

  public disconnectPlayer(playerId: string): void {
    const p = this.getPlayer(playerId);
    if (p && !p.isBot) {
      p.connected = false;
      this.emit();
    }
  }

  public leaveLobby(playerId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'lobby') {
      return { ok: false, error: 'Só é possível trocar de ficha no lobby.' };
    }
    const idx = this.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return { ok: false, error: 'Jogador não encontrado.' };
    const [removed] = this.players.splice(idx, 1);
    if (removed.isHost) {
      const nextHuman = this.players.find((p) => !p.isBot) ?? this.players[0];
      if (nextHuman) nextHuman.isHost = true;
    }
    this.emit();
    return { ok: true };
  }

  public addBots(hostId: string, targetTotal = 6): { ok: boolean; error?: string } {
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode adicionar bots.' };
    if (this.phase !== 'lobby') return { ok: false, error: 'Só é possível no lobby.' };

    const clampedTarget = Math.min(16, Math.max(6, targetTotal));
    let profileIdx = 0;
    while (this.players.length < clampedTarget && profileIdx < BOT_PROFILES.length * 2) {
      const prof = BOT_PROFILES[profileIdx % BOT_PROFILES.length];
      profileIdx++;
      let botName = `${prof.name} (Bot)`;
      if (this.players.some((p) => p.name === botName)) {
        botName = `${prof.name} #${profileIdx}`;
      }
      const taken = new Set(this.players.map((p) => p.avatar));
      const freeAvatar =
        (!taken.has(prof.avatar) ? prof.avatar : null) ??
        AVATAR_IDS.find((id) => !taken.has(id)) ??
        prof.avatar;

      this.players.push({
        id: randomId('bot'),
        token: randomId('btok'),
        name: botName,
        avatar: freeAvatar,
        isHost: false,
        alive: true,
        connected: true,
        isBot: true,
        role: null,
        currentRoomId: null,
        currentAction: null,
        inventory: [],
        bluffDeclaredItems: [],
        clonedBadgeArmed: false,
        clonedBadgeUsed: false,
        disjuntorUsed: false,
        quests: [],
        secret: null,
        cards: [],
        readyForPhase: false,
        wantsEndMeeting: false,
        alibiSubmitted: null,
        vote: null,
        verifyResults: [],
        questsCompleted: 0,
      });
    }
    this.emit();
    return { ok: true };
  }

  public removeBots(hostId: string): { ok: boolean; error?: string } {
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode remover bots.' };
    if (this.phase !== 'lobby') return { ok: false, error: 'Só é possível no lobby.' };
    this.players = this.players.filter((p) => !p.isBot);
    this.emit();
    return { ok: true };
  }

  public updateRules(hostId: string, partial: Partial<GameRules>): { ok: boolean; error?: string } {
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode alterar regras.' };
    return this.applyRulesUpdate(partial);
  }

  public updateRulesFromTv(partial: Partial<GameRules>): { ok: boolean; error?: string } {
    return this.applyRulesUpdate(partial);
  }

  private applyRulesUpdate(partial: Partial<GameRules>): { ok: boolean; error?: string } {
    if (this.phase !== 'lobby') return { ok: false, error: 'Só é possível alterar regras no lobby.' };

    this.rules = {
      mode:
        partial.mode === 'sala_unica' || partial.mode === 'classico' || partial.mode === 'misterio'
          ? partial.mode
          : this.rules.mode,
      revealRoleOnVote:
        typeof partial.revealRoleOnVote === 'boolean'
          ? partial.revealRoleOnVote
          : this.rules.revealRoleOnVote,
      playIntroTrailer:
        typeof partial.playIntroTrailer === 'boolean'
          ? partial.playIntroTrailer
          : this.rules.playIntroTrailer,
      expedienteSeconds: clampNum(partial.expedienteSeconds, 30, 600, this.rules.expedienteSeconds),
      ataqueSeconds: clampNum(partial.ataqueSeconds, 15, 120, this.rules.ataqueSeconds),
      alibiSeconds: clampNum(partial.alibiSeconds, 30, 300, this.rules.alibiSeconds),
      reuniaoSeconds: clampNum(partial.reuniaoSeconds, 30, 600, this.rules.reuniaoSeconds),
      votacaoSeconds: clampNum(partial.votacaoSeconds, 30, 300, this.rules.votacaoSeconds),
    };
    this.emit();
    return { ok: true };
  }

  public startGame(hostId: string): { ok: boolean; error?: string } {
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode iniciar a partida.' };
    if (this.phase !== 'lobby') return { ok: false, error: 'A partida já está em andamento.' };
    if (this.players.length < 6 || this.players.length > 16) {
      return {
        ok: false,
        error: `São necessários entre 6 e 16 jogadores (atual: ${this.players.length}). Use "Completar com Bots" para testar sozinho.`,
      };
    }

    this.resetMatchData();
    this.matchId = randomId('match');
    this.matchStartedAt = Date.now();
    const dist = getRoleDistribution(this.players.length);
    if (this.isSingleRoom()) {
      // Sala Única: só assassinos e funcionários (as cartas fazem o papel de investigação)
      dist.detective = 0;
      dist.doctor = 0;
    }
    const shuffledPlayers = shuffle(this.players);
    const roleDeck: Role[] = [];
    for (let i = 0; i < dist.assassins; i++) roleDeck.push('assassin');
    for (let i = 0; i < dist.detective; i++) roleDeck.push('detective');
    for (let i = 0; i < dist.doctor; i++) roleDeck.push('doctor');
    while (roleDeck.length < shuffledPlayers.length) roleDeck.push('employee');

    const shuffledRoles = shuffle(roleDeck);
    shuffledPlayers.forEach((p, idx) => {
      const role = shuffledRoles[idx];
      p.role = role;
      p.alive = true;
      p.inventory = role === 'assassin' && !this.isSingleRoom() ? ['grampeador_turbinado'] : [];
      p.cards = [this.drawRandomCard()];
      p.quests = this.isSingleRoom() ? [] : this.generateInitialQuests(role === 'assassin');
    });

    // Modo Mistério: cada jogador recebe um segredo diferente (inocentes também têm o que esconder)
    const secretDeck = shuffle(MYSTERY_SECRETS);
    this.players.forEach((p, idx) => {
      p.secret = this.isMystery() ? secretDeck[idx % secretDeck.length] : null;
    });

    const nonAssassinCount = this.players.filter((p) => p.role !== 'assassin').length;
    this.questGoal = this.isSingleRoom() ? 0 : nonAssassinCount * 3;
    this.questProgress = 0;
    this.round = 0;

    if (this.rules.playIntroTrailer) {
      this.phase = 'trailer';
      this.scheduleTransition(70, () => this.startRolesPhase());
    } else {
      this.startRolesPhase();
    }
    this.emit();
    return { ok: true };
  }

  public startRolesPhase(): void {
    if (this.phase === 'roles') return;
    this.phase = 'roles';
    this.scheduleTransition(7, () => this.startRoundExpediente());
    this.emit();
  }

  public skipTrailer(hostId: string): { ok: boolean; error?: string } {
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode pular o trailer.' };
    if (this.phase !== 'trailer') return { ok: false, error: 'O trailer não está sendo exibido.' };
    this.startRolesPhase();
    return { ok: true };
  }

  public completeTrailerFromTv(): void {
    if (this.phase === 'trailer') {
      this.startRolesPhase();
    }
  }

  public playAgain(hostId: string): { ok: boolean; error?: string } {
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode reiniciar.' };
    this.clearTimer();
    this.resetMatchData();
    this.phase = 'lobby';
    this.phaseEndsAt = null;
    this.phaseDurationSeconds = 0;
    this.emit();
    return { ok: true };
  }

  private resetMatchData(): void {
    this.round = 0;
    this.questProgress = 0;
    this.questGoal = 0;
    this.blackoutThisRound = false;
    this.attackUsedThisRound = false;
    this.pendingAttack = null;
    this.doctorProtectedId = null;
    this.doctorLastProtectedId = null;
    this.doctorSelfProtectUsed = false;
    this.detectiveUsed = false;
    this.interrogationResult = null;
    this.interrogationAnnouncedRound = null;
    this.witnessClues = {};
    this.assassinChat = [];
    this.reports = [];
    this.plantao = null;
    this.alibis = [];
    this.cardEvents = [];
    this.meetingExtensionsUsed = 0;
    this.activeChallengeTimer = null;
    this.voteResult = null;
    this.winner = null;
    this.winReason = null;
    this.ghostPowerRound = {};
    this.ghostWhispers = {};
    this.hauntedRooms = [];
    this.voteHistory = [];
    this.killLog = [];
    this.doctorSaves = {};

    for (const room of ROOM_LIST) {
      this.roomVisitorsThisRound[room.id] = new Set();
    }

    for (const p of this.players) {
      p.questsCompleted = 0;
      p.alive = true;
      p.role = null;
      p.currentRoomId = null;
      p.currentAction = null;
      p.inventory = [];
      p.bluffDeclaredItems = [];
      p.clonedBadgeArmed = false;
      p.clonedBadgeUsed = false;
      p.disjuntorUsed = false;
      p.quests = [];
      p.secret = null;
      p.cards = [];
      p.readyForPhase = false;
      p.wantsEndMeeting = false;
      p.alibiSubmitted = null;
      p.vote = null;
      p.verifyResults = [];
    }
  }

  private isSingleRoom(): boolean {
    return this.rules.mode === 'sala_unica' || this.rules.mode === 'misterio';
  }

  private isMystery(): boolean {
    return this.rules.mode === 'misterio';
  }

  private drawRandomCard(): CardInstance {
    const pool = this.isSingleRoom() ? SINGLE_ROOM_CARD_POOL : CARD_POOL;
    const type = pool[Math.floor(Math.random() * pool.length)];
    return { id: randomId('card'), type };
  }

  private generateInitialQuests(isFake: boolean): QuestTask[] {
    const pickedRooms = shuffle(ROOM_LIST).slice(0, 3);
    return pickedRooms.map((r) => ({
      id: randomId('q'),
      roomId: r.id,
      title: r.questName,
      minigameTitle: r.minigameTitle,
      requiredItem: r.requiredItem,
      completed: false,
      isFake,
    }));
  }

  private generateNextQuest(existing: QuestTask[], isFake: boolean): QuestTask {
    const activeRooms = new Set(existing.filter((q) => !q.completed).map((q) => q.roomId));
    const candidates = ROOM_LIST.filter((r) => !activeRooms.has(r.id));
    const pool = candidates.length > 0 ? candidates : ROOM_LIST;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    return {
      id: randomId('q'),
      roomId: picked.id,
      title: picked.questName,
      minigameTitle: picked.minigameTitle,
      requiredItem: picked.requiredItem,
      completed: false,
      isFake,
    };
  }

  // ==================== PHASE TRANSITIONS ====================

  public startRoundExpediente(): void {
    this.round += 1;
    this.phase = 'expediente';
    this.blackoutThisRound = false;
    this.attackUsedThisRound = false;
    this.pendingAttack = null;
    this.doctorProtectedId = null;
    this.witnessClues = {};
    this.plantao = null;
    this.alibis = [];
    this.cardEvents = [];
    this.activeChallengeTimer = null;
    this.voteResult = null;
    this.meetingExtensionsUsed = 0;
    this.hauntedRooms = [];

    for (const room of ROOM_LIST) {
      this.roomVisitorsThisRound[room.id] = new Set();
    }

    for (const p of this.players) {
      p.currentRoomId = this.isSingleRoom() ? 'reuniao' : null;
      p.currentAction = null;
      p.readyForPhase = false;
      p.wantsEndMeeting = false;
      p.alibiSubmitted = null;
      p.vote = null;
    }

    // Deal 1 card every 2 rounds after round 1 (rounds 3, 5, 7...), max 2 in hand
    if (this.round > 1 && (this.isSingleRoom() || this.round % 2 === 1)) {
      for (const p of this.alivePlayers()) {
        if (p.cards.length < 2) {
          p.cards.push(this.drawRandomCard());
        }
      }
    }

    this.scheduleTransition(this.rules.expedienteSeconds, () => this.startAtaque());
    this.runBotsForExpediente();
    this.emit();
  }

  private startAtaque(): void {
    if (this.isSingleRoom()) {
      // Sala Única: não existe fase de ataque separada — o tempo acabou sem ninguém ser eliminado
      this.resolveAtaqueAndStartPlantao();
      return;
    }
    this.phase = 'ataque';
    for (const p of this.players) {
      p.readyForPhase = false;
    }
    this.scheduleTransition(this.rules.ataqueSeconds, () => this.resolveAtaqueAndStartPlantao());
    this.runBotsForAtaque();
    this.emit();
  }

  private resolveAtaqueAndStartPlantao(): void {
    let victim: InternalPlayer | null = null;
    let savedByDoctor = false;
    let attackRoomId: RoomId | null = null;

    if (this.pendingAttack) {
      const attacker = this.getPlayer(this.pendingAttack.attackerId);
      const target = this.getPlayer(this.pendingAttack.targetId);
      attackRoomId = this.pendingAttack.roomId;

      if (attacker && attacker.alive && target && target.alive) {
        if (this.doctorProtectedId === target.id) {
          savedByDoctor = true;
          victim = target;
          const doc = this.players.find((p) => p.role === 'doctor');
          if (doc) this.doctorSaves[doc.id] = (this.doctorSaves[doc.id] ?? 0) + 1;
        } else {
          target.alive = false;
          victim = target;
          this.killLog.push({ attackerId: attacker.id, victimId: target.id, round: this.round });

          if (this.isMystery()) {
            this.dealMysteryClues(attacker, target);
          }

          // Witness clues if blackout wasn't used
          if (!this.blackoutThisRound && !this.isSingleRoom()) {
            const witnesses = this.alivePlayers().filter(
              (p) =>
                p.id !== attacker.id &&
                p.id !== target.id &&
                p.currentRoomId === attackRoomId
            );
            for (const witness of witnesses) {
              const innocentCandidates = this.alivePlayers().filter(
                (p) => p.id !== attacker.id && p.id !== witness.id
              );
              const decoy =
                innocentCandidates.length > 0
                  ? innocentCandidates[Math.floor(Math.random() * innocentCandidates.length)]
                  : witness;
              const suspects = shuffle([
                { id: attacker.id, name: attacker.name, avatar: attacker.avatar },
                { id: decoy.id, name: decoy.name, avatar: decoy.avatar },
              ]);
              this.witnessClues[witness.id] = {
                round: this.round,
                roomId: attackRoomId,
                suspects,
              };
            }
          }
        }
      }
    }

    // Update doctor memory
    if (this.doctorProtectedId) {
      const doc = this.players.find((p) => p.role === 'doctor');
      if (doc && this.doctorProtectedId === doc.id) {
        this.doctorSelfProtectUsed = true;
      }
      this.doctorLastProtectedId = this.doctorProtectedId;
    } else {
      this.doctorLastProtectedId = null;
    }
    this.doctorProtectedId = null;

    const euphemism =
      CORPORATE_EUPHEMISMS[Math.floor(Math.random() * CORPORATE_EUPHEMISMS.length)];

    if (victim && savedByDoctor) {
      this.plantao = {
        round: this.round,
        victimId: victim.id,
        victimName: victim.name,
        victimAvatar: victim.avatar,
        roomId: attackRoomId,
        savedByDoctor: true,
        blackoutUsed: this.blackoutThisRound,
        headline: `Milagre no expediente! ${victim.name} foi salvo(a) pelo Médico!`,
        subheadline: `Houve tentativa em ${ROOMS[attackRoomId!].name}, mas o atendimento médico evitou o afastamento.`,
      };
    } else if (victim) {
      this.plantao = {
        round: this.round,
        victimId: victim.id,
        victimName: victim.name,
        victimAvatar: victim.avatar,
        roomId: attackRoomId,
        savedByDoctor: false,
        blackoutUsed: this.blackoutThisRound,
        headline: `${victim.name} foi afastado(a) permanentemente!`,
        subheadline: `Encontrado(a) em ${ROOMS[attackRoomId!].name} — ${euphemism}`,
      };
      if (this.isMystery()) {
        this.plantao.headline = `${victim.name} foi encontrado(a) sem vida!`;
        this.plantao.subheadline =
          MYSTERY_NARRATOR_LINES[Math.floor(Math.random() * MYSTERY_NARRATOR_LINES.length)];
      }
    } else {
      this.plantao = {
        round: this.round,
        victimId: null,
        victimName: null,
        victimAvatar: null,
        roomId: null,
        savedByDoctor: false,
        blackoutUsed: this.blackoutThisRound,
        headline: 'Expediente sem baixas na firma!',
        subheadline: this.blackoutThisRound
          ? 'Houve queda de energia, mas ninguém foi desligado.'
          : 'Todo mundo bateu o ponto inteiro hoje... por enquanto.',
      };
    }

    this.phase = 'plantao';

    if (this.checkAssassinWin()) {
      this.scheduleTransition(6, () => this.finishGame('assassins', 'Os assassinos igualaram o número dos demais vivos!'));
      this.emit();
      return;
    }

    // No Mistério o narrador fala mais, então o Plantão dura mais tempo
    this.scheduleTransition(this.isMystery() && victim && !savedByDoctor ? 16 : 7, () =>
      this.isSingleRoom() ? this.finalizeAlibiAndStartReuniao() : this.startAlibi()
    );
    this.emit();
  }

  private startAlibi(): void {
    this.phase = 'alibi';
    this.scheduleTransition(this.rules.alibiSeconds, () => this.finalizeAlibiAndStartReuniao());
    this.runBotsForAlibi();
    this.emit();
  }

  private finalizeAlibiAndStartReuniao(): void {
    this.alibis = this.isSingleRoom()
      ? []
      : this.alivePlayers().map((p) => {
      if (p.alibiSubmitted) {
        return {
          playerId: p.id,
          playerName: p.name,
          avatar: p.avatar,
          roomId: p.alibiSubmitted.roomId,
          actionText: p.alibiSubmitted.actionText,
        };
      }
      return {
        playerId: p.id,
        playerName: p.name,
        avatar: p.avatar,
        roomId: p.currentRoomId ?? 'recepcao',
        actionText: p.currentAction ?? 'Tomando um ar no corredor',
      };
    });

    this.phase = 'reuniao';
    if (this.isMystery()) this.startMysteryInterrogation();
    this.scheduleTransition(this.rules.reuniaoSeconds, () => this.startVotacao());
    this.emit();
  }

  /**
   * Modo Mistério: cada vivo recebe uma pista privada com 3 suspeitos.
   * Para os inocentes, o assassino de verdade está na lista; o assassino recebe uma lista falsa.
   * Comparar as listas em voz alta é a graça (e o assassino pode mentir).
   */
  private dealMysteryClues(attacker: InternalPlayer, victim: InternalPlayer): void {
    const alive = this.alivePlayers();
    const toSuspect = (p: InternalPlayer) => ({ id: p.id, name: p.name, avatar: p.avatar });
    for (const viewer of alive) {
      let suspects;
      if (viewer.role === 'assassin') {
        const pool = alive.filter((p) => p.role !== 'assassin' && p.id !== viewer.id && p.id !== victim.id);
        suspects = shuffle(pool).slice(0, 3).map(toSuspect);
      } else {
        const decoys = shuffle(
          alive.filter((p) => p.id !== attacker.id && p.id !== viewer.id && p.id !== victim.id)
        ).slice(0, 2);
        suspects = shuffle([attacker, ...decoys]).map(toSuspect);
      }
      if (suspects.length === 0) continue;
      this.witnessClues[viewer.id] = { round: this.round, roomId: 'reuniao', suspects };
    }
  }

  /** Modo Mistério: a TV sorteia uma dupla e uma pergunta para abrir a Reunião. */
  private startMysteryInterrogation(): void {
    const alive = this.alivePlayers();
    if (alive.length < 2) return;
    const [asker, target] = shuffle(alive);
    const question = MYSTERY_QUESTIONS[Math.floor(Math.random() * MYSTERY_QUESTIONS.length)];
    const endsAt = Date.now() + 40_000;
    this.activeChallengeTimer = {
      label: question,
      targetName: target.name,
      endsAt,
      kind: 'questionar',
    };
    this.cardEvents.push({
      id: randomId('ce'),
      round: this.round,
      type: 'em_branco',
      actorId: asker.id,
      actorName: asker.name,
      targetPlayerId: target.id,
      targetPlayerName: target.name,
      questionText: question,
      timerEndsAt: endsAt,
      createdAt: Date.now(),
    });
  }

  private startVotacao(): void {
    this.phase = 'votacao';
    this.voteResult = null;
    this.activeChallengeTimer = null;
    for (const p of this.players) {
      p.vote = null;
    }
    this.scheduleTransition(this.rules.votacaoSeconds, () => this.finalizeVotacao());
    this.runBotsForVotacao();
    this.emit();
  }

  private finalizeVotacao(): void {
    const alive = this.alivePlayers();
    const counts = new Map<string, number>();
    const revealList: VoteRevealEntry[] = [];

    for (const voter of alive) {
      const choice = voter.vote ?? 'skip';
      counts.set(choice, (counts.get(choice) ?? 0) + 1);
      const targetPlayer = choice === 'skip' ? null : this.getPlayer(choice);
      revealList.push({
        voterId: voter.id,
        voterName: voter.name,
        targetId: choice,
        targetName: choice === 'skip' ? 'Pular' : targetPlayer?.name ?? 'Desconhecido',
      });
    }

    let topChoice: string | null = null;
    let topCount = 0;
    let isTie = false;

    for (const [choice, count] of counts.entries()) {
      if (count > topCount) {
        topCount = count;
        topChoice = choice;
        isTie = false;
      } else if (count === topCount) {
        isTie = true;
      }
    }

    if (!topChoice || topChoice === 'skip' || isTie) {
      this.voteResult = {
        round: this.round,
        firedPlayerId: null,
        firedPlayerName: null,
        firedPlayerAvatar: null,
        revealedRole: null,
        wasTieOrSkip: true,
        votes: revealList,
        headline: isTie
          ? 'Empate na votação! O RH arquivou o processo.'
          : 'Maioria pulou! Ninguém foi demitido nesta rodada.',
      };
    } else {
      const fired = this.getPlayer(topChoice)!;
      fired.alive = false;
      const revealedRole = this.rules.revealRoleOnVote ? fired.role : null;
      this.voteResult = {
        round: this.round,
        firedPlayerId: fired.id,
        firedPlayerName: fired.name,
        firedPlayerAvatar: fired.avatar,
        revealedRole,
        wasTieOrSkip: false,
        votes: revealList,
        headline: `${fired.name} foi demitido(a) pela firma!`,
      };
    }

    if (this.voteResult) this.voteHistory.push(this.voteResult);

    if (this.aliveAssassins().length === 0) {
      this.scheduleTransition(7, () =>
        this.finishGame('employees', 'Todos os assassinos foram demitidos da firma!')
      );
      this.emit();
      return;
    }

    if (this.checkAssassinWin()) {
      this.scheduleTransition(7, () =>
        this.finishGame('assassins', 'Os assassinos igualaram o número dos demais vivos!')
      );
      this.emit();
      return;
    }

    this.scheduleTransition(7, () => this.startRoundExpediente());
    this.emit();
  }

  private checkAssassinWin(): boolean {
    const assassins = this.aliveAssassins().length;
    const others = this.aliveNonAssassins().length;
    return assassins > 0 && assassins >= others;
  }

  private finishGame(winner: 'employees' | 'assassins', reason: string): void {
    this.clearTimer();
    this.phase = 'fim';
    this.phaseEndsAt = null;
    this.phaseDurationSeconds = 0;
    this.winner = winner;
    this.winReason = reason;
    this.emit();
  }

  // ==================== PLAYER ACTIONS ====================

  public selectRoom(
    playerId: string,
    roomId: RoomId,
    actionLabel?: string
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'expediente') {
      return { ok: false, error: 'Só é possível escolher cômodo durante o Expediente.' };
    }
    const player = this.getPlayer(playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    const room = ROOMS[roomId];
    if (!room) return { ok: false, error: 'Cômodo inválido.' };

    // Locked check: Assassins and Ghosts can enter any room; living non-assassins need the key
    if (room.lockedBy && player.alive && player.role !== 'assassin') {
      if (!player.inventory.includes(room.lockedBy)) {
        const neededName = ITEMS[room.lockedBy].name;
        return { ok: false, error: `Sala trancada! Você precisa de: ${neededName}.` };
      }
    }

    player.currentRoomId = roomId;
    player.currentAction = actionLabel ?? `Em ${room.name}`;
    if (player.alive) {
      this.roomVisitorsThisRound[roomId].add(player.id);
    }
    this.emit();
    return { ok: true };
  }

  public pickupItem(playerId: string, itemId: ItemId): { ok: boolean; error?: string } {
    if (this.phase !== 'expediente') {
      return { ok: false, error: 'Itens só podem ser pegos durante o Expediente.' };
    }
    const player = this.getPlayer(playerId);
    if (!player || !player.alive) {
      return { ok: false, error: 'Apenas jogadores vivos podem carregar itens.' };
    }
    if (!player.currentRoomId) {
      return { ok: false, error: 'Escolha um cômodo primeiro.' };
    }
    const room = ROOMS[player.currentRoomId];
    const allowed =
      player.role === 'assassin'
        ? [...room.pickupItems, ...room.assassinPickupItems]
        : room.pickupItems;

    if (!allowed.includes(itemId)) {
      return { ok: false, error: 'Este item não está neste cômodo.' };
    }
    if (player.inventory.includes(itemId)) {
      return { ok: false, error: 'Você já está carregando este item.' };
    }
    if (player.inventory.length >= 3) {
      return { ok: false, error: 'Inventário cheio (máximo 3 itens). Descarte um antes.' };
    }

    player.inventory.push(itemId);
    player.currentAction = `Procurando itens em ${room.name}`;
    this.emit();
    return { ok: true };
  }

  public dropItem(playerId: string, itemId: ItemId): { ok: boolean; error?: string } {
    const player = this.getPlayer(playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };
    if (itemId === 'grampeador_turbinado') {
      return { ok: false, error: 'Você não pode descartar o Grampeador turbinado.' };
    }
    player.inventory = player.inventory.filter((i) => i !== itemId);
    this.emit();
    return { ok: true };
  }

  public completeQuest(playerId: string, questId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'expediente') {
      return { ok: false, error: 'Quests só podem ser concluídas no Expediente.' };
    }
    const player = this.getPlayer(playerId);
    if (!player) return { ok: false, error: 'Jogador não encontrado.' };

    const quest = player.quests.find((q) => q.id === questId && !q.completed);
    if (!quest) return { ok: false, error: 'Quest não encontrada ou já concluída.' };

    if (player.currentRoomId !== quest.roomId) {
      return { ok: false, error: `Entre em ${ROOMS[quest.roomId].name} para concluir essa quest.` };
    }

    // Living non-assassins need required item; ghosts and assassins (faking) can run it
    if (quest.requiredItem && player.alive && player.role !== 'assassin') {
      if (!player.inventory.includes(quest.requiredItem)) {
        return {
          ok: false,
          error: `Você precisa do item "${ITEMS[quest.requiredItem].name}" para essa quest.`,
        };
      }
    }

    quest.completed = true;
    player.currentAction = `Fazendo ${quest.title}`;

    if (player.role !== 'assassin') {
      player.questsCompleted += 1;
      this.questProgress = Math.min(this.questGoal, this.questProgress + 1);
      if (this.questProgress >= this.questGoal) {
        this.finishGame('employees', 'A barra de quests da firma atingiu 100%!');
        return { ok: true };
      }
      // Replenish so players can keep helping if teammates died/stalled
      const activeCount = player.quests.filter((q) => !q.completed).length;
      if (activeCount < 3) {
        player.quests.push(this.generateNextQuest(player.quests, false));
      }
    } else {
      const activeCount = player.quests.filter((q) => !q.completed).length;
      if (activeCount < 3) {
        player.quests.push(this.generateNextQuest(player.quests, true));
      }
    }

    this.emit();
    return { ok: true };
  }

  // ==================== PODERES DOS FANTASMAS ====================

  private ghostCanAct(ghostId: string): { ok: true; ghost: InternalPlayer } | { ok: false; error: string } {
    if (!['expediente', 'ataque', 'reuniao'].includes(this.phase)) {
      return { ok: false, error: 'Fantasmas só agem no Expediente, no Ataque ou na Reunião.' };
    }
    const ghost = this.getPlayer(ghostId);
    if (!ghost) return { ok: false, error: 'Jogador não encontrado.' };
    if (ghost.alive) return { ok: false, error: 'Apenas fantasmas têm esse poder.' };
    if (this.ghostPowerRound[ghostId] === this.round) {
      return { ok: false, error: 'Você já usou seu poder de fantasma nesta rodada.' };
    }
    return { ok: true, ghost };
  }

  private pushWhisper(targetId: string, text: string): void {
    const list = this.ghostWhispers[targetId] ?? [];
    list.push({ id: randomId('wh'), round: this.round, text });
    this.ghostWhispers[targetId] = list.slice(-6);
  }

  /** Cochicha para um colega vivo uma dica (verdadeira ou não!) sobre um cômodo. */
  public ghostWhisper(
    ghostId: string,
    targetId: string,
    roomId: RoomId,
    kind: GhostWhisperKind
  ): { ok: boolean; error?: string } {
    const check = this.ghostCanAct(ghostId);
    if (!check.ok) return check;
    const target = this.getPlayer(targetId);
    if (!target || !target.alive) return { ok: false, error: 'Escolha um colega vivo para ouvir o sussurro.' };
    const room = ROOMS[roomId];
    if (!room) return { ok: false, error: 'Cômodo inválido.' };
    if (kind !== 'suspeita' && kind !== 'segura') return { ok: false, error: 'Tipo de sussurro inválido.' };

    const place = this.isSingleRoom() ? 'no escritório' : `em ${room.name}`;
    const text =
      kind === 'suspeita'
        ? `Um fantasma sussurra: “Algo estranho acontece ${place}…”`
        : this.isSingleRoom()
          ? 'Um fantasma sussurra: “Por enquanto, o escritório parece seguro.”'
          : `Um fantasma sussurra: “${room.name} parece segura. Por enquanto.”`;
    this.pushWhisper(targetId, text);
    this.ghostPowerRound[ghostId] = this.round;
    this.emit();
    return { ok: true };
  }

  /** Assombra um cômodo: quem está lá sente um arrepio e a TV avisa a firma. */
  public ghostHaunt(ghostId: string, roomId: RoomId): { ok: boolean; error?: string } {
    if (this.isSingleRoom()) return { ok: false, error: 'Não há outros cômodos para assombrar.' };
    const check = this.ghostCanAct(ghostId);
    if (!check.ok) return check;
    if (this.phase === 'reuniao') {
      return { ok: false, error: 'Assombrar só é possível no Expediente ou no Ataque.' };
    }
    const room = ROOMS[roomId];
    if (!room) return { ok: false, error: 'Cômodo inválido.' };

    if (!this.hauntedRooms.includes(roomId)) this.hauntedRooms.push(roomId);
    for (const p of this.alivePlayers()) {
      if (p.currentRoomId === roomId) {
        this.pushWhisper(p.id, `👻 Um arrepio gelado percorre ${room.name}. Há uma presença aqui…`);
      }
    }
    this.ghostPowerRound[ghostId] = this.round;
    this.emit();
    return { ok: true };
  }

  // ==================== ESTATÍSTICAS DA NOITE ====================

  private computeNightAwards(): NightAward[] {
    if (this.phase !== 'fim') return [];
    const awards: NightAward[] = [];
    const who = (p: InternalPlayer) => ({ playerId: p.id, playerName: p.name, avatar: p.avatar });
    const topBy = (
      list: InternalPlayer[],
      score: (p: InternalPlayer) => number,
      min = 1
    ): { p: InternalPlayer; n: number } | null => {
      let best: { p: InternalPlayer; n: number } | null = null;
      for (const p of list) {
        const n = score(p);
        if (n >= min && (!best || n > best.n)) best = { p, n };
      }
      return best;
    };

    const votesOnAssassins = new Map<string, number>();
    const votesReceived = new Map<string, number>();
    for (const vr of this.voteHistory) {
      for (const v of vr.votes) {
        if (v.targetId === 'skip') continue;
        const target = this.getPlayer(v.targetId);
        const voter = this.getPlayer(v.voterId);
        if (!target || !voter) continue;
        votesReceived.set(target.id, (votesReceived.get(target.id) ?? 0) + 1);
        if (target.role === 'assassin' && voter.role !== 'assassin') {
          votesOnAssassins.set(voter.id, (votesOnAssassins.get(voter.id) ?? 0) + 1);
        }
      }
    }

    const assassins = this.players.filter((p) => p.role === 'assassin');
    const innocents = this.players.filter((p) => p.role !== 'assassin');

    const sharp = topBy(innocents, (p) => votesOnAssassins.get(p.id) ?? 0);
    if (sharp) {
      awards.push({ id: 'faro', emoji: '🕵️', title: 'Faro Afiado', ...who(sharp.p),
        detail: `Votou em assassinos ${sharp.n}x` });
    }

    // Mentiroso: assassino com menos votos contra (empate: quem sobreviveu)
    let liar: InternalPlayer | null = null;
    for (const a of assassins) {
      const n = votesReceived.get(a.id) ?? 0;
      const cur = liar ? (votesReceived.get(liar.id) ?? 0) : Infinity;
      if (n < cur || (n === cur && a.alive && liar && !liar.alive)) liar = a;
    }
    if (liar) {
      const n = votesReceived.get(liar.id) ?? 0;
      awards.push({ id: 'mentiroso', emoji: '🎭', title: 'Mentiroso do Ano', ...who(liar),
        detail: n === 0 ? 'Nunca recebeu um único voto' : `Só ${n} voto${n === 1 ? '' : 's'} contra a noite toda` });
    }

    const predator = topBy(assassins, (p) => this.killLog.filter((k) => k.attackerId === p.id).length);
    if (predator) {
      awards.push({ id: 'predador', emoji: '🔪', title: 'Predador do Expediente', ...who(predator.p),
        detail: `${predator.n} afastamento${predator.n === 1 ? '' : 's'}` });
    }

    const wronged = topBy(innocents, (p) => votesReceived.get(p.id) ?? 0, 2);
    if (wronged) {
      awards.push({ id: 'injusticado', emoji: '⚖️', title: 'Injustiçado da Firma', ...who(wronged.p),
        detail: `Recebeu ${wronged.n} votos sendo inocente` });
    }

    const worker = topBy(innocents, (p) => p.questsCompleted);
    if (worker) {
      awards.push({ id: 'funcionario', emoji: '📋', title: 'Funcionário do Mês', ...who(worker.p),
        detail: `${worker.n} quest${worker.n === 1 ? '' : 's'} concluída${worker.n === 1 ? '' : 's'}` });
    }

    const guardian = topBy(this.players, (p) => this.doctorSaves[p.id] ?? 0);
    if (guardian) {
      awards.push({ id: 'anjo', emoji: '🛡️', title: 'Anjo da Guarda', ...who(guardian.p),
        detail: `${guardian.n} salvamento${guardian.n === 1 ? '' : 's'} do Médico` });
    }
    return awards;
  }

  public doctorProtect(doctorId: string, targetId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'expediente') {
      return { ok: false, error: 'Proteção só é escolhida durante o Expediente.' };
    }
    const doctor = this.getPlayer(doctorId);
    if (!doctor || !doctor.alive || doctor.role !== 'doctor') {
      return { ok: false, error: 'Apenas o Médico vivo pode proteger.' };
    }
    const target = this.getPlayer(targetId);
    if (!target || !target.alive) {
      return { ok: false, error: 'Alvo inválido ou já afastado.' };
    }
    if (target.id === this.doctorLastProtectedId) {
      return { ok: false, error: 'Não é permitido proteger a mesma pessoa duas rodadas seguidas.' };
    }
    if (target.id === doctor.id && this.doctorSelfProtectUsed) {
      return { ok: false, error: 'Você só pode proteger a si mesmo 1 vez por partida.' };
    }

    this.doctorProtectedId = target.id;
    this.emit();
    return { ok: true };
  }

  public useDisjuntor(playerId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'expediente') {
      return { ok: false, error: 'O Disjuntor só pode ser acionado no Expediente.' };
    }
    const player = this.getPlayer(playerId);
    if (!player || !player.alive || player.role !== 'assassin') {
      return { ok: false, error: 'Apenas um Assassino vivo pode usar o Disjuntor.' };
    }
    if (player.disjuntorUsed || !player.inventory.includes('disjuntor')) {
      return { ok: false, error: 'Você não possui um Disjuntor disponível.' };
    }

    player.disjuntorUsed = true;
    player.inventory = player.inventory.filter((i) => i !== 'disjuntor');
    this.blackoutThisRound = true;
    this.emit();
    return { ok: true };
  }

  public setBluffItems(playerId: string, items: ItemId[]): { ok: boolean; error?: string } {
    const player = this.getPlayer(playerId);
    if (!player || player.role !== 'assassin') {
      return { ok: false, error: 'Apenas assassinos usam blefe de itens.' };
    }
    player.bluffDeclaredItems = items.slice(0, 3);
    this.emit();
    return { ok: true };
  }

  public toggleClonedBadge(playerId: string): { ok: boolean; error?: string } {
    const player = this.getPlayer(playerId);
    if (!player || !player.alive || player.role !== 'assassin') {
      return { ok: false, error: 'Apenas um Assassino vivo pode usar Crachá clonado.' };
    }
    if (player.clonedBadgeUsed || !player.inventory.includes('cracha_clonado')) {
      return { ok: false, error: 'Crachá clonado indisponível.' };
    }
    player.clonedBadgeArmed = !player.clonedBadgeArmed;
    this.emit();
    return { ok: true };
  }

  public sendAssassinChat(playerId: string, text: string): { ok: boolean; error?: string } {
    const player = this.getPlayer(playerId);
    if (!player || player.role !== 'assassin') {
      return { ok: false, error: 'Acesso negado ao chat secreto.' };
    }
    const clean = text.trim().slice(0, 140);
    if (!clean) return { ok: false, error: 'Mensagem vazia.' };
    this.assassinChat.push({
      id: randomId('msg'),
      senderId: player.id,
      senderName: player.name,
      text: clean,
      timestamp: Date.now(),
    });
    if (this.assassinChat.length > 40) {
      this.assassinChat = this.assassinChat.slice(-40);
    }
    this.emit();
    return { ok: true };
  }

  public addReport(
    authorId: string,
    targetId: string,
    tag: CaseReportTag,
    text: string
  ): { ok: boolean; error?: string } {
    if (this.phase === 'lobby' || this.phase === 'trailer' || this.phase === 'roles') {
      return { ok: false, error: 'Relatórios só podem ser registrados durante a partida.' };
    }
    const author = this.getPlayer(authorId);
    if (!author || !author.alive) {
      return { ok: false, error: 'Apenas agentes ativos podem registrar relatórios oficiais.' };
    }
    const target = this.getPlayer(targetId);
    if (!target) {
      return { ok: false, error: 'Suspeito não encontrado.' };
    }
    const cleanText = text.trim().slice(0, 160);
    if (!cleanText) {
      return { ok: false, error: 'Escreva o conteúdo do relatório antes de registrar.' };
    }
    const validTag: CaseReportTag =
      tag === 'suspeito' || tag === 'avistado' || tag === 'confiavel' || tag === 'observacao'
        ? tag
        : 'observacao';

    this.reports.unshift({
      id: randomId('rep'),
      round: this.round,
      authorId: author.id,
      authorName: author.name,
      targetId: target.id,
      targetName: target.name,
      tag: validTag,
      text: cleanText,
      createdAt: Date.now(),
    });
    if (this.reports.length > 60) {
      this.reports = this.reports.slice(0, 60);
    }
    this.emit();
    return { ok: true };
  }

  public markReadyExpediente(playerId: string): void {
    if (this.phase !== 'expediente') return;
    const p = this.getPlayer(playerId);
    if (!p) return;
    p.readyForPhase = true;
    if (this.alivePlayers().every((pl) => pl.readyForPhase)) {
      this.startAtaque();
      return;
    }
    this.emit();
  }

  /** Sala Única: o assassino elimina quem quiser, a qualquer momento do expediente. */
  private performAttackSingleRoom(
    assassinId: string,
    targetId: string
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'expediente') {
      return { ok: false, error: 'Você só pode eliminar alguém durante o expediente.' };
    }
    const assassin = this.getPlayer(assassinId);
    if (!assassin || !assassin.alive || assassin.role !== 'assassin') {
      return { ok: false, error: 'Apenas um Assassino vivo pode eliminar.' };
    }
    if (this.attackUsedThisRound) {
      return { ok: false, error: 'Já houve uma eliminação nesta rodada.' };
    }
    const target = this.getPlayer(targetId);
    if (!target || !target.alive || target.role === 'assassin') {
      return { ok: false, error: 'Alvo inválido.' };
    }
    this.attackUsedThisRound = true;
    this.pendingAttack = { attackerId: assassin.id, targetId: target.id, roomId: 'reuniao' };
    // Resolve na hora: o corpo é encontrado e a fase de investigação começa
    this.resolveAtaqueAndStartPlantao();
    return { ok: true };
  }

  public performAttack(assassinId: string, targetId: string): { ok: boolean; error?: string } {
    if (this.isSingleRoom()) return this.performAttackSingleRoom(assassinId, targetId);
    if (this.phase !== 'ataque') {
      return { ok: false, error: 'Ataques só acontecem na fase de Ataque.' };
    }
    const assassin = this.getPlayer(assassinId);
    if (!assassin || !assassin.alive || assassin.role !== 'assassin') {
      return { ok: false, error: 'Apenas um Assassino vivo pode atacar.' };
    }
    if (!assassin.inventory.includes('grampeador_turbinado')) {
      return { ok: false, error: 'É necessário ter o Grampeador turbinado para atacar.' };
    }
    if (this.attackUsedThisRound) {
      return { ok: false, error: 'A equipe de assassinos já realizou o ataque desta rodada.' };
    }
    const target = this.getPlayer(targetId);
    if (!target || !target.alive || target.role === 'assassin') {
      return { ok: false, error: 'Alvo inválido.' };
    }
    if (!assassin.currentRoomId || target.currentRoomId !== assassin.currentRoomId) {
      return { ok: false, error: 'O alvo precisa estar no mesmo cômodo que você.' };
    }

    this.attackUsedThisRound = true;
    this.pendingAttack = {
      attackerId: assassin.id,
      targetId: target.id,
      roomId: assassin.currentRoomId,
    };
    this.emit();
    return { ok: true };
  }

  public submitAlibi(
    playerId: string,
    roomId: RoomId,
    actionText: string
  ): { ok: boolean; error?: string } {
    if (this.phase !== 'alibi') {
      return { ok: false, error: 'Fase de álibi encerrada.' };
    }
    const player = this.getPlayer(playerId);
    if (!player || !player.alive) {
      return { ok: false, error: 'Apenas jogadores vivos enviam álibi.' };
    }
    if (!ROOMS[roomId]) return { ok: false, error: 'Cômodo inválido.' };

    player.alibiSubmitted = {
      roomId,
      actionText: actionText.trim().slice(0, 60) || 'Trabalhando normalmente',
    };

    if (this.alivePlayers().every((p) => p.alibiSubmitted !== null)) {
      this.finalizeAlibiAndStartReuniao();
      return { ok: true };
    }
    this.emit();
    return { ok: true };
  }

  public interrogatePlayer(detectiveId: string, targetId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'reuniao' && this.phase !== 'expediente') {
      return { ok: false, error: 'Interrogatório só pode ser usado no Expediente ou Reunião.' };
    }
    const det = this.getPlayer(detectiveId);
    if (!det || !det.alive || det.role !== 'detective') {
      return { ok: false, error: 'Apenas o Detetive vivo pode interrogar.' };
    }
    if (this.detectiveUsed) {
      return { ok: false, error: 'Você já usou seu interrogatório nesta partida.' };
    }
    const target = this.getPlayer(targetId);
    if (!target || !target.alive || target.id === det.id) {
      return { ok: false, error: 'Escolha um colega vivo para interrogar.' };
    }

    this.detectiveUsed = true;
    this.interrogationResult = {
      targetId: target.id,
      targetName: target.name,
      realInventory: [...target.inventory],
      round: this.round,
    };
    this.interrogationAnnouncedRound = this.round;
    this.emit();
    return { ok: true };
  }

  public playCard(
    playerId: string,
    cardId: string,
    payload: {
      targetPlayerId?: string;
      targetRoomId?: RoomId;
      itemId?: ItemId;
      questionText?: string;
    }
  ): { ok: boolean; error?: string } {
    const cardPhaseOk =
      this.phase === 'reuniao' || (this.isSingleRoom() && this.phase === 'expediente');
    if (!cardPhaseOk) {
      return {
        ok: false,
        error: this.isSingleRoom()
          ? 'Cartas só podem ser usadas no expediente ou na Reunião.'
          : 'Cartas só podem ser usadas na Reunião.',
      };
    }
    const actor = this.getPlayer(playerId);
    if (!actor || !actor.alive) {
      return { ok: false, error: 'Apenas jogadores vivos podem jogar cartas.' };
    }
    const cardIdx = actor.cards.findIndex((c) => c.id === cardId);
    if (cardIdx === -1) return { ok: false, error: 'Carta não encontrada na sua mão.' };
    const card = actor.cards[cardIdx];

    if (card.type === 'em_branco') {
      const target = payload.targetPlayerId ? this.getPlayer(payload.targetPlayerId) : null;
      const q = payload.questionText?.trim().slice(0, 120);
      if (!target || !target.alive || !q) {
        return { ok: false, error: 'Escolha o alvo e escreva a pergunta.' };
      }
      actor.cards.splice(cardIdx, 1);
      this.cardEvents.push({
        id: randomId('ce'),
        round: this.round,
        type: 'em_branco',
        actorId: actor.id,
        actorName: actor.name,
        targetPlayerId: target.id,
        targetPlayerName: target.name,
        questionText: q,
        createdAt: Date.now(),
      });
    } else if (card.type === 'verificar_item') {
      const target = payload.targetPlayerId ? this.getPlayer(payload.targetPlayerId) : null;
      const itemId = payload.itemId;
      if (!target || !target.alive || !itemId || !ITEMS[itemId]) {
        return { ok: false, error: 'Escolha o jogador e o item para verificar.' };
      }
      actor.cards.splice(cardIdx, 1);

      let hasItem = target.inventory.includes(itemId);
      if (
        !hasItem &&
        target.role === 'assassin' &&
        target.clonedBadgeArmed &&
        !target.clonedBadgeUsed &&
        target.inventory.includes('cracha_clonado')
      ) {
        hasItem = true;
        target.clonedBadgeUsed = true;
        target.clonedBadgeArmed = false;
        target.inventory = target.inventory.filter((i) => i !== 'cracha_clonado');
      }

      const visibleInventoryDisguised = target.inventory.map((id) => {
        const def = ITEMS[id];
        return target.role === 'assassin' && def.disguiseName ? def.disguiseName : def.name;
      });

      actor.verifyResults.push({
        cardId: card.id,
        targetId: target.id,
        targetName: target.name,
        itemId,
        hasItem,
        visibleInventoryDisguised,
        round: this.round,
      });

      this.cardEvents.push({
        id: randomId('ce'),
        round: this.round,
        type: 'verificar_item',
        actorId: actor.id,
        actorName: actor.name,
        targetPlayerId: target.id,
        targetPlayerName: target.name,
        createdAt: Date.now(),
      });
    } else if (card.type === 'questionar') {
      const target = payload.targetPlayerId ? this.getPlayer(payload.targetPlayerId) : null;
      if (!target || !target.alive) {
        return { ok: false, error: 'Escolha um jogador vivo para questionar.' };
      }
      actor.cards.splice(cardIdx, 1);
      const endsAt = Date.now() + 30_000;
      this.activeChallengeTimer = {
        label: 'Diga onde estava e com quem!',
        targetName: target.name,
        endsAt,
        kind: 'questionar',
      };
      this.cardEvents.push({
        id: randomId('ce'),
        round: this.round,
        type: 'questionar',
        actorId: actor.id,
        actorName: actor.name,
        targetPlayerId: target.id,
        targetPlayerName: target.name,
        timerEndsAt: endsAt,
        createdAt: Date.now(),
      });
    } else if (card.type === 'camera_seguranca') {
      const roomId = payload.targetRoomId;
      if (!roomId || !ROOMS[roomId]) {
        return { ok: false, error: 'Escolha um cômodo para checar a câmera.' };
      }
      actor.cards.splice(cardIdx, 1);
      const count = this.roomVisitorsThisRound[roomId]?.size ?? 0;
      this.cardEvents.push({
        id: randomId('ce'),
        round: this.round,
        type: 'camera_seguranca',
        actorId: actor.id,
        actorName: actor.name,
        targetRoomId: roomId,
        cameraCount: count,
        createdAt: Date.now(),
      });
    } else if (card.type === 'silencio_estagiario') {
      const target = payload.targetPlayerId ? this.getPlayer(payload.targetPlayerId) : null;
      if (!target || !target.alive) {
        return { ok: false, error: 'Escolha um jogador vivo para silenciar.' };
      }
      actor.cards.splice(cardIdx, 1);
      const endsAt = Date.now() + 30_000;
      this.activeChallengeTimer = {
        label: 'Silêncio, estagiário! Proibido falar!',
        targetName: target.name,
        endsAt,
        kind: 'silencio',
      };
      this.cardEvents.push({
        id: randomId('ce'),
        round: this.round,
        type: 'silencio_estagiario',
        actorId: actor.id,
        actorName: actor.name,
        targetPlayerId: target.id,
        targetPlayerName: target.name,
        timerEndsAt: endsAt,
        createdAt: Date.now(),
      });
    }

    this.emit();
    return { ok: true };
  }

  public toggleEndMeeting(playerId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'reuniao') {
      return { ok: false, error: 'Só é possível encerrar durante a Reunião.' };
    }
    const player = this.getPlayer(playerId);
    if (!player || !player.alive) {
      return { ok: false, error: 'Apenas jogadores vivos votam para encerrar.' };
    }
    player.wantsEndMeeting = !player.wantsEndMeeting;

    const alive = this.alivePlayers();
    const yesCount = alive.filter((p) => p.wantsEndMeeting).length;
    if (yesCount > alive.length / 2) {
      this.startVotacao();
      return { ok: true };
    }
    this.emit();
    return { ok: true };
  }

  public extendMeeting(hostId: string): { ok: boolean; error?: string } {
    if (this.phase !== 'reuniao') {
      return { ok: false, error: 'Só é possível estender durante a Reunião.' };
    }
    const host = this.getPlayer(hostId);
    if (!host?.isHost) return { ok: false, error: 'Apenas o anfitrião pode estender o tempo.' };
    if (this.meetingExtensionsUsed >= this.maxMeetingExtensions) {
      return { ok: false, error: 'Limite de 2 prorrogações atingido.' };
    }
    this.meetingExtensionsUsed += 1;
    const remainingMs = Math.max(0, (this.phaseEndsAt ?? Date.now()) - Date.now());
    const newSeconds = Math.ceil(remainingMs / 1000) + 120;
    this.scheduleTransition(newSeconds, () => this.startVotacao());
    this.emit();
    return { ok: true };
  }

  public castVote(playerId: string, targetId: string | 'skip'): { ok: boolean; error?: string } {
    if (this.phase !== 'votacao' || this.voteResult !== null) {
      return { ok: false, error: 'Votação não está aberta.' };
    }
    const player = this.getPlayer(playerId);
    if (!player || !player.alive) {
      return { ok: false, error: 'Apenas jogadores vivos podem votar.' };
    }
    if (targetId !== 'skip') {
      const target = this.getPlayer(targetId);
      if (!target || !target.alive) {
        return { ok: false, error: 'Alvo inválido.' };
      }
    }

    player.vote = targetId;
    if (this.alivePlayers().every((p) => p.vote !== null)) {
      this.finalizeVotacao();
      return { ok: true };
    }
    this.emit();
    return { ok: true };
  }

  // ==================== BOTS (SOLO TESTING SUPPORT) ====================

  private runBotsForExpediente(): void {
    if (this.isSingleRoom()) {
      for (const bot of this.players.filter((p) => p.isBot && p.alive)) {
        bot.currentAction = 'No escritório';
        bot.readyForPhase = true;
      }
      // Assassino-bot ataca em um momento aleatório do expediente (com chance de esperar)
      const round = this.round;
      for (const bot of this.aliveAssassins().filter((p) => p.isBot)) {
        if (Math.random() < 0.7) {
          const delay = 8000 + Math.random() * Math.max(1000, this.rules.expedienteSeconds * 1000 * 0.7);
          const t = setTimeout(() => {
            if (this.phase !== 'expediente' || this.round !== round || this.attackUsedThisRound) return;
            const targets = this.aliveNonAssassins();
            if (bot.alive && targets.length > 0) {
              this.performAttackSingleRoom(bot.id, targets[Math.floor(Math.random() * targets.length)].id);
            }
          }, delay);
          t.unref?.();
        }
      }
      return;
    }
    const bots = this.players.filter((p) => p.isBot);
    for (const bot of bots) {
      const accessibleRooms = ROOM_LIST.filter(
        (r) => !r.lockedBy || !bot.alive || bot.role === 'assassin' || bot.inventory.includes(r.lockedBy)
      );
      const chosenRoom =
        accessibleRooms[Math.floor(Math.random() * accessibleRooms.length)] ?? ROOMS.recepcao;
      bot.currentRoomId = chosenRoom.id;
      bot.currentAction = `Trabalhando em ${chosenRoom.name}`;
      if (bot.alive) {
        this.roomVisitorsThisRound[chosenRoom.id].add(bot.id);
      }

      if (bot.alive && chosenRoom.pickupItems.length > 0 && bot.inventory.length < 3) {
        const item = chosenRoom.pickupItems[0];
        if (!bot.inventory.includes(item)) bot.inventory.push(item);
      }

      if (bot.role === 'doctor' && bot.alive) {
        const candidates = this.alivePlayers().filter(
          (p) =>
            p.id !== this.doctorLastProtectedId &&
            (p.id !== bot.id || !this.doctorSelfProtectUsed)
        );
        if (candidates.length > 0) {
          this.doctorProtectedId = candidates[Math.floor(Math.random() * candidates.length)].id;
        }
      }
      bot.readyForPhase = true;
    }
  }

  private runBotsForAtaque(): void {
    const assassinBots = this.aliveAssassins().filter((p) => p.isBot);
    for (const bot of assassinBots) {
      if (this.attackUsedThisRound) break;
      const targets = this.aliveNonAssassins().filter(
        (p) => p.currentRoomId && p.currentRoomId === bot.currentRoomId
      );
      if (targets.length > 0 && Math.random() < 0.75) {
        this.performAttack(bot.id, targets[0].id);
      }
    }
  }

  private runBotsForAlibi(): void {
    for (const bot of this.alivePlayers().filter((p) => p.isBot)) {
      bot.alibiSubmitted = {
        roomId: bot.currentRoomId ?? 'recepcao',
        actionText: bot.currentAction ?? 'Fazendo tarefas do setor',
      };
    }
  }

  private runBotsForVotacao(): void {
    const aliveBots = this.alivePlayers().filter((p) => p.isBot);
    for (const bot of aliveBots) {
      bot.vote = 'skip';
    }
  }

  // ==================== STATE PROJECTIONS (SECRET SAFE) ====================

  private toPublicPlayer(p: InternalPlayer): PublicPlayer {
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isHost: p.isHost,
      alive: p.alive,
      connected: p.connected,
      isBot: p.isBot,
      hasSubmittedAlibi: p.alibiSubmitted !== null,
      hasVoted: p.vote !== null,
      wantsEndMeeting: p.wantsEndMeeting,
      readyForPhase: p.readyForPhase,
    };
  }

  private getRevealedRoles(): Record<string, Role> | null {
    if (this.phase !== 'fim') return null;
    const map: Record<string, Role> = {};
    for (const p of this.players) {
      if (p.role) map[p.id] = p.role;
    }
    return map;
  }

  public getMatchHistoryRecord() {
    if (this.phase !== 'fim' || !this.winner || !this.matchId || !this.matchStartedAt) return null;
    const host = this.players.find((player) => player.isHost);
    const winningRole = this.winner === 'assassins' ? 'assassin' : 'employee';
    const winners = this.players.filter((player) =>
      this.winner === 'assassins' ? player.role === 'assassin' : player.role !== 'assassin'
    );
    const finishedAt = Date.now();
    return {
      id: this.matchId,
      roomCode: this.roomCode,
      startedAt: new Date(this.matchStartedAt).toISOString(),
      finishedAt: new Date(finishedAt).toISOString(),
      durationSeconds: Math.max(0, Math.round((finishedAt - this.matchStartedAt) / 1000)),
      host: host ? { id: host.id, name: host.name, isBot: host.isBot } : null,
      winner: this.winner,
      winReason: this.winReason,
      winningPlayers: winners.map((player) => ({
        id: player.id, name: player.name, avatar: player.avatar, isBot: player.isBot,
      })),
      players: this.players.map((player) => ({
        id: player.id, name: player.name, avatar: player.avatar, isBot: player.isBot,
        role: player.role, aliveAtEnd: player.alive,
      })),
      playerCount: this.players.length,
      rounds: this.round,
    };
  }

  public getLobbyMeta(): LobbyRoomMeta {
    return {
      roomCode: this.roomCode,
      phase: this.phase,
      playerCount: this.players.length,
      takenAvatars: this.players.map((p) => ({ avatar: p.avatar, playerName: p.name })),
    };
  }

  public getTvState(): TvGameState {
    return {
      roomCode: this.roomCode,
      joinUrl: `${this.joinUrlBase}/play/${this.roomCode}`,
      phase: this.phase,
      round: this.round,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationSeconds: this.phaseDurationSeconds,
      rules: this.rules,
      players: this.players.map((p) => this.toPublicPlayer(p)),
      questProgress: this.questProgress,
      questGoal: this.questGoal,
      blackoutActive: this.blackoutThisRound,
      plantao: this.plantao,
      alibis: this.alibis,
      cardEvents: this.cardEvents,
      interrogationAnnouncedRound: this.interrogationAnnouncedRound,
      meetingExtensionsUsed: this.meetingExtensionsUsed,
      maxMeetingExtensions: this.maxMeetingExtensions,
      activeChallengeTimer:
        this.activeChallengeTimer && this.activeChallengeTimer.endsAt > Date.now()
          ? this.activeChallengeTimer
          : null,
      voteResult: this.voteResult,
      reports: this.reports,
      winner: this.winner,
      winReason: this.winReason,
      revealedRoles: this.getRevealedRoles(),
      hauntedRooms: [...this.hauntedRooms],
      nightAwards: this.computeNightAwards(),
      serverNow: Date.now(),
    };
  }

  public getPlayerState(playerId: string): PlayerGameState | null {
    const self = this.getPlayer(playerId);
    if (!self) return null;

    const hideSecretsForTrailer = this.phase === 'trailer';
    const isAssassin = !hideSecretsForTrailer && self.role === 'assassin';
    const fellowAssassins = isAssassin
      ? this.players
          .filter((p) => p.role === 'assassin' && p.id !== self.id)
          .map((p) => ({
            id: p.id,
            name: p.name,
            avatar: p.avatar,
            alive: p.alive,
          }))
      : [];

    const playersInCurrentRoom =
      self.currentRoomId && (this.phase === 'expediente' || this.phase === 'ataque')
        ? this.alivePlayers()
            .filter((p) => p.id !== self.id && p.currentRoomId === self.currentRoomId)
            .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar }))
        : [];

    return {
      mySecret: this.isMystery() && !hideSecretsForTrailer ? self.secret : null,
      roomCode: this.roomCode,
      selfId: self.id,
      playerToken: self.token,
      phase: this.phase,
      round: this.round,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationSeconds: this.phaseDurationSeconds,
      rules: this.rules,
      self: this.toPublicPlayer(self),
      role: hideSecretsForTrailer ? null : self.role,
      fellowAssassins,
      assassinChat: isAssassin ? this.assassinChat : [],
      players: this.players.map((p) => this.toPublicPlayer(p)),
      currentRoomId: self.currentRoomId,
      currentAction: self.currentAction,
      inventory: [...self.inventory],
      bluffDeclaredItems: isAssassin ? [...self.bluffDeclaredItems] : [],
      clonedBadgeArmed: isAssassin ? self.clonedBadgeArmed : false,
      clonedBadgeUsed: isAssassin ? self.clonedBadgeUsed : false,
      disjuntorUsed: isAssassin ? self.disjuntorUsed : false,
      attackUsedThisRound: isAssassin ? this.attackUsedThisRound : false,
      playersInCurrentRoom,
      quests: self.quests,
      questProgress: this.questProgress,
      questGoal: this.questGoal,
      doctorProtectedId: self.role === 'doctor' ? this.doctorProtectedId : null,
      doctorLastProtectedId: self.role === 'doctor' ? this.doctorLastProtectedId : null,
      doctorSelfProtectUsed: self.role === 'doctor' ? this.doctorSelfProtectUsed : false,
      detectiveUsed: self.role === 'detective' ? this.detectiveUsed : false,
      interrogationResult: self.role === 'detective' ? this.interrogationResult : null,
      witnessClue: this.witnessClues[self.id] ?? null,
      cards: self.cards,
      verifyResults: self.verifyResults,
      plantao: this.plantao,
      alibis: this.alibis,
      cardEvents: this.cardEvents,
      meetingExtensionsUsed: this.meetingExtensionsUsed,
      maxMeetingExtensions: this.maxMeetingExtensions,
      myVote: self.vote,
      voteResult: this.voteResult,
      reports: this.reports,
      winner: this.winner,
      winReason: this.winReason,
      revealedRoles: this.getRevealedRoles(),
      blackoutActive: this.blackoutThisRound,
      hauntedRooms: [...this.hauntedRooms],
      nightAwards: this.computeNightAwards(),
      ghostPowerUsed: this.ghostPowerRound[self.id] === this.round,
      ghostWhispers: self.alive ? [...(this.ghostWhispers[self.id] ?? [])] : [],
      serverNow: Date.now(),
    };
  }
}

function clampNum(val: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}
