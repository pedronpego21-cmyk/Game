export type Role = 'assassin' | 'detective' | 'doctor' | 'employee';

export type Phase =
  | 'lobby'
  | 'trailer'
  | 'roles'
  | 'expediente'
  | 'ataque'
  | 'plantao'
  | 'alibi'
  | 'reuniao'
  | 'votacao'
  | 'fim';

export type RoomId =
  | 'recepcao'
  | 'copa'
  | 'ti'
  | 'rh'
  | 'arquivo'
  | 'almoxarifado'
  | 'diretoria'
  | 'reuniao';

export type ItemId =
  | 'cracha_mestre'
  | 'chave_arquivo'
  | 'pendrive'
  | 'po_cafe'
  | 'atestado'
  | 'grampeador_turbinado'
  | 'disjuntor'
  | 'cracha_clonado';

export type CardType =
  | 'em_branco'
  | 'verificar_item'
  | 'questionar'
  | 'camera_seguranca'
  | 'silencio_estagiario';

export type AvatarId =
  | 'avatar_1'
  | 'avatar_2'
  | 'avatar_3'
  | 'avatar_4'
  | 'avatar_5'
  | 'avatar_6'
  | 'avatar_7'
  | 'avatar_8'
  | 'avatar_9'
  | 'avatar_10'
  | 'avatar_11'
  | 'avatar_12'
  | 'avatar_13'
  | 'avatar_14';

export interface RoomDefinition {
  id: RoomId;
  name: string;
  questName: string;
  minigameTitle: string;
  minigameDescription: string;
  requiredItem: ItemId | null;
  lockedBy: ItemId | null;
  pickupItems: ItemId[];
  assassinPickupItems: ItemId[];
  color: string;
  description: string;
}

export interface ItemDefinition {
  id: ItemId;
  name: string;
  category: 'Chave' | 'Quest' | 'Assassino';
  effect: string;
  disguiseName?: string;
}

export interface CardDefinition {
  type: CardType;
  name: string;
  description: string;
}

export interface CardInstance {
  id: string;
  type: CardType;
}

export interface QuestTask {
  id: string;
  roomId: RoomId;
  title: string;
  minigameTitle: string;
  requiredItem: ItemId | null;
  completed: boolean;
  isFake?: boolean;
}

export type GameMode = 'classico' | 'sala_unica' | 'misterio';

/** Modos em que todos ficam no mesmo local, sem quests (Sala Única e Mistério). */
export function isSingleRoomMode(mode: GameMode): boolean {
  return mode === 'sala_unica' || mode === 'misterio';
}

export interface GameRules {
  /**
   * classico: cômodos, itens e quests
   * sala_unica: um só local, sem quests, assassino ataca quando quiser
   * misterio: como a Sala Única, mas com segredos pessoais, pistas privadas e interrogatórios sorteados (estilo "Morto Não Fala")
   */
  mode: GameMode;
  revealRoleOnVote: boolean;
  playIntroTrailer: boolean;
  expedienteSeconds: number;
  ataqueSeconds: number;
  alibiSeconds: number;
  reuniaoSeconds: number;
  votacaoSeconds: number;
}

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  isBot: boolean;
  hasSubmittedAlibi: boolean;
  hasVoted: boolean;
  wantsEndMeeting: boolean;
  readyForPhase: boolean;
}

export interface AlibiEntry {
  playerId: string;
  playerName: string;
  avatar: AvatarId;
  roomId: RoomId;
  actionText: string;
}

export interface PublicCardEvent {
  id: string;
  round: number;
  type: CardType;
  actorId: string;
  actorName: string;
  targetPlayerId?: string;
  targetPlayerName?: string;
  targetRoomId?: RoomId;
  questionText?: string;
  cameraCount?: number;
  timerEndsAt?: number;
  createdAt: number;
}

export interface PlantaoReport {
  round: number;
  victimId: string | null;
  victimName: string | null;
  victimAvatar: AvatarId | null;
  roomId: RoomId | null;
  savedByDoctor: boolean;
  blackoutUsed: boolean;
  headline: string;
  subheadline: string;
}

export interface VoteRevealEntry {
  voterId: string;
  voterName: string;
  targetId: string | 'skip';
  targetName: string;
}

export interface VoteResult {
  round: number;
  firedPlayerId: string | null;
  firedPlayerName: string | null;
  firedPlayerAvatar: AvatarId | null;
  revealedRole: Role | null;
  wasTieOrSkip: boolean;
  votes: VoteRevealEntry[];
  headline: string;
}

export interface AssassinChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export type CaseReportTag = 'suspeito' | 'avistado' | 'confiavel' | 'observacao';

export interface CaseReport {
  id: string;
  round: number;
  authorId: string;
  authorName: string;
  targetId: string;
  targetName: string;
  tag: CaseReportTag;
  text: string;
  createdAt: number;
}

export interface LobbyRoomMeta {
  roomCode: string;
  phase: Phase;
  playerCount: number;
  takenAvatars: { avatar: AvatarId; playerName: string }[];
}

export interface WitnessClue {
  round: number;
  roomId: RoomId;
  suspects: { id: string; name: string; avatar: AvatarId }[];
}

export interface InterrogationResult {
  targetId: string;
  targetName: string;
  realInventory: ItemId[];
  round: number;
}

export interface VerifyItemResult {
  cardId: string;
  targetId: string;
  targetName: string;
  itemId: ItemId;
  hasItem: boolean;
  visibleInventoryDisguised: string[];
  round: number;
}

export interface GhostWhisper {
  id: string;
  round: number;
  text: string;
}

export interface NightAward {
  id: string;
  emoji: string;
  title: string;
  playerId: string;
  playerName: string;
  avatar: AvatarId;
  detail: string;
}

export type GhostWhisperKind = 'suspeita' | 'segura';

export interface TvGameState {
  hauntedRooms: RoomId[];
  nightAwards: NightAward[];
  roomCode: string;
  joinUrl: string;
  phase: Phase;
  round: number;
  phaseEndsAt: number | null;
  phaseDurationSeconds: number;
  rules: GameRules;
  players: PublicPlayer[];
  questProgress: number;
  questGoal: number;
  blackoutActive: boolean;
  plantao: PlantaoReport | null;
  alibis: AlibiEntry[];
  cardEvents: PublicCardEvent[];
  interrogationAnnouncedRound: number | null;
  meetingExtensionsUsed: number;
  maxMeetingExtensions: number;
  activeChallengeTimer: {
    label: string;
    targetName: string;
    endsAt: number;
    kind: 'questionar' | 'silencio';
  } | null;
  voteResult: VoteResult | null;
  reports: CaseReport[];
  winner: 'employees' | 'assassins' | null;
  winReason: string | null;
  revealedRoles: Record<string, Role> | null;
  serverNow: number;
}

export interface PlayerGameState {
  /** Modo Mistério: segredo pessoal que só este jogador vê (null nos outros modos). */
  mySecret: string | null;
  hauntedRooms: RoomId[];
  nightAwards: NightAward[];
  ghostPowerUsed: boolean;
  ghostWhispers: GhostWhisper[];
  roomCode: string;
  selfId: string;
  playerToken: string;
  phase: Phase;
  round: number;
  phaseEndsAt: number | null;
  phaseDurationSeconds: number;
  rules: GameRules;
  self: PublicPlayer;
  role: Role | null;
  fellowAssassins: { id: string; name: string; avatar: AvatarId; alive: boolean }[];
  assassinChat: AssassinChatMessage[];
  players: PublicPlayer[];
  currentRoomId: RoomId | null;
  currentAction: string | null;
  inventory: ItemId[];
  bluffDeclaredItems: ItemId[];
  clonedBadgeArmed: boolean;
  clonedBadgeUsed: boolean;
  disjuntorUsed: boolean;
  attackUsedThisRound: boolean;
  playersInCurrentRoom: { id: string; name: string; avatar: AvatarId }[];
  quests: QuestTask[];
  questProgress: number;
  questGoal: number;
  doctorProtectedId: string | null;
  doctorLastProtectedId: string | null;
  doctorSelfProtectUsed: boolean;
  detectiveUsed: boolean;
  interrogationResult: InterrogationResult | null;
  witnessClue: WitnessClue | null;
  cards: CardInstance[];
  verifyResults: VerifyItemResult[];
  plantao: PlantaoReport | null;
  alibis: AlibiEntry[];
  cardEvents: PublicCardEvent[];
  meetingExtensionsUsed: number;
  maxMeetingExtensions: number;
  myVote: string | 'skip' | null;
  voteResult: VoteResult | null;
  reports: CaseReport[];
  winner: 'employees' | 'assassins' | null;
  winReason: string | null;
  revealedRoles: Record<string, Role> | null;
  blackoutActive: boolean;
  serverNow: number;
}

export interface AvatarDefinition {
  id: AvatarId;
  label: string;
  badgeCode: string;
  jobTitle: string;
  image: string;
  color: string;
}

export const AVATAR_LIST: AvatarDefinition[] = [
  { id: 'avatar_1', label: 'Agente 01', badgeCode: 'EXP-01', jobTitle: 'Analista de Operações', image: '/avatars/avatar-1.png?v=polaroid2', color: '#b91c1c' },
  { id: 'avatar_2', label: 'Agente 02', badgeCode: 'EXP-02', jobTitle: 'Estagiário de Campo', image: '/avatars/avatar-2.png?v=polaroid2', color: '#991b1b' },
  { id: 'avatar_3', label: 'Agente 03', badgeCode: 'EXP-03', jobTitle: 'Coordenador Comercial', image: '/avatars/avatar-3.png?v=polaroid2', color: '#dc2626' },
  { id: 'avatar_4', label: 'Agente 04', badgeCode: 'EXP-04', jobTitle: 'Relações Públicas', image: '/avatars/avatar-4.png?v=polaroid2', color: '#b91c1c' },
  { id: 'avatar_5', label: 'Agente 05', badgeCode: 'EXP-05', jobTitle: 'Analista de RH', image: '/avatars/avatar-5.png?v=polaroid2', color: '#991b1b' },
  { id: 'avatar_6', label: 'Agente 06', badgeCode: 'EXP-06', jobTitle: 'Gestora de Contas', image: '/avatars/avatar-6.png?v=polaroid2', color: '#dc2626' },
  { id: 'avatar_7', label: 'Agente 07', badgeCode: 'EXP-07', jobTitle: 'Técnico de TI', image: '/avatars/avatar-7.png?v=polaroid2', color: '#b91c1c' },
  { id: 'avatar_8', label: 'Agente 08', badgeCode: 'EXP-08', jobTitle: 'Auditoria Interna', image: '/avatars/avatar-8.png?v=polaroid2', color: '#991b1b' },
  { id: 'avatar_9', label: 'Agente 09', badgeCode: 'EXP-09', jobTitle: 'Supervisor Financeiro', image: '/avatars/avatar-9.png?v=polaroid2', color: '#dc2626' },
  { id: 'avatar_10', label: 'Agente 10', badgeCode: 'EXP-10', jobTitle: 'Diretor de Compliance', image: '/avatars/avatar-10.png?v=polaroid2', color: '#b91c1c' },
  { id: 'avatar_11', label: 'Agente 11', badgeCode: 'EXP-11', jobTitle: 'Assistente de Marketing', image: '/avatars/avatar-11.png?v=polaroid2', color: '#dc2626' },
  { id: 'avatar_12', label: 'Agente 12', badgeCode: 'EXP-12', jobTitle: 'Assistente Administrativa', image: '/avatars/avatar-12.png?v=polaroid2', color: '#b91c1c' },
  { id: 'avatar_13', label: 'Agente 13', badgeCode: 'EXP-13', jobTitle: 'Designer de Conteúdo', image: '/avatars/avatar-13.png?v=polaroid2', color: '#991b1b' },
  { id: 'avatar_14', label: 'Agente 14', badgeCode: 'EXP-14', jobTitle: 'Gerente de Segurança', image: '/avatars/avatar-14.png?v=polaroid2', color: '#dc2626' },
];
