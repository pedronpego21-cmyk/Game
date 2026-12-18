import type {
  AvatarId,
  GameMode,
  CardDefinition,
  CardType,
  GameRules,
  ItemDefinition,
  ItemId,
  RoomDefinition,
  RoomId,
} from '../../shared/types.js';

export const AVATAR_IDS: AvatarId[] = [
  'avatar_1',
  'avatar_2',
  'avatar_3',
  'avatar_4',
  'avatar_5',
  'avatar_6',
  'avatar_7',
  'avatar_8',
  'avatar_9',
  'avatar_10',
  'avatar_11',
  'avatar_12',
  'avatar_13',
  'avatar_14',
];

export const DEFAULT_RULES: GameRules = {
  revealRoleOnVote: true,
  playIntroTrailer: true,
  expedienteSeconds: 90,
  ataqueSeconds: 15,
  alibiSeconds: 60,
  reuniaoSeconds: 300,
  votacaoSeconds: 30,
};

export const ROOMS: Record<Extract<RoomId, 'recepcao' | 'copa' | 'ti' | 'rh' | 'arquivo' | 'almoxarifado' | 'diretoria' | 'reuniao'>, RoomDefinition> = {
  recepcao: {
    id: 'recepcao',
    name: 'Recepção',
    questName: 'Assinar o ponto',
    minigameTitle: 'Desenhar a assinatura',
    minigameDescription: 'Assine a folha de ponto eletrônica sem borrar.',
    requiredItem: null,
    lockedBy: null,
    pickupItems: ['atestado', 'chave_arquivo'],
    assassinPickupItems: ['cracha_clonado'],
    color: '#fef3c7',
    description: 'Entrada do escritório com catraca, balcão e relógio de ponto.',
  },
  copa: {
    id: 'copa',
    name: 'Copa',
    questName: 'Fazer o café',
    minigameTitle: 'Tocar os ingredientes na ordem',
    minigameDescription: 'Prepare o combustível oficial da firma na sequência certa.',
    requiredItem: 'po_cafe',
    lockedBy: null,
    pickupItems: ['po_cafe'],
    assassinPickupItems: [],
    color: '#ffedd5',
    description: 'Cafeteira industrial, geladeira com marmitas e fofocas.',
  },
  ti: {
    id: 'ti',
    name: 'Sala de TI',
    questName: 'Reiniciar o servidor',
    minigameTitle: 'Ligar os cabos por cor',
    minigameDescription: 'Conecte os cabos coloridos antes que o sistema caia de vez.',
    requiredItem: 'pendrive',
    lockedBy: null,
    pickupItems: ['pendrive'],
    assassinPickupItems: ['disjuntor'],
    color: '#e0e7ff',
    description: 'Cabos piscando, ar-condicionado congelante e rack barulhento.',
  },
  rh: {
    id: 'rh',
    name: 'RH',
    questName: 'Entregar o atestado',
    minigameTitle: 'Achar o papel certo',
    minigameDescription: 'Encontre o documento oficial no meio da papelada.',
    requiredItem: 'atestado',
    lockedBy: null,
    pickupItems: ['cracha_mestre', 'atestado'],
    assassinPickupItems: [],
    color: '#fce7f3',
    description: 'Pasta de funcionários, comunicados passivo-agressivos e formulários.',
  },
  arquivo: {
    id: 'arquivo',
    name: 'Arquivo',
    questName: 'Organizar as pastas',
    minigameTitle: 'Ordenar por número',
    minigameDescription: 'Coloque os dossiês em ordem numérica crescente.',
    requiredItem: 'chave_arquivo',
    lockedBy: 'chave_arquivo',
    pickupItems: ['cracha_mestre', 'pendrive'],
    assassinPickupItems: [],
    color: '#e2e8f0',
    description: 'Sala trancada cheia de gavetas metálicas e segredos antigos.',
  },
  almoxarifado: {
    id: 'almoxarifado',
    name: 'Almoxarifado',
    questName: 'Buscar suprimentos',
    minigameTitle: 'Jogo da memória',
    minigameDescription: 'Ache os pares de suprimentos de escritório.',
    requiredItem: null,
    lockedBy: null,
    pickupItems: ['po_cafe', 'pendrive', 'chave_arquivo'],
    assassinPickupItems: ['disjuntor'],
    color: '#dcfce7',
    description: 'Caixas de sulfite, grampos, toners e itens esquecidos.',
  },
  diretoria: {
    id: 'diretoria',
    name: 'Diretoria',
    questName: 'Carimbar o contrato',
    minigameTitle: 'Tocar no momento certo',
    minigameDescription: 'Acerte a zona verde para carimbar o contrato milionário.',
    requiredItem: 'cracha_mestre',
    lockedBy: 'cracha_mestre',
    pickupItems: ['cracha_mestre'],
    assassinPickupItems: ['cracha_clonado'],
    color: '#fee2e2',
    description: 'Sala envidraçada de acesso restrito com cadeira giratória cara.',
  },
  reuniao: {
    id: 'reuniao',
    name: 'Sala de Reunião',
    questName: 'Montar a apresentação',
    minigameTitle: 'Ordenar os slides',
    minigameDescription: 'Organize os 4 slides do pitch antes da call começar.',
    requiredItem: 'pendrive',
    lockedBy: null,
    pickupItems: ['pendrive', 'atestado'],
    assassinPickupItems: [],
    color: '#dbeafe',
    description: 'Mesa longa, projetor ligado e quadro branco rabiscado.',
  },
};


export const OFFICE_ROOM_LIST: RoomDefinition[] = Object.values(ROOMS);
export const FARM_ROOMS: Record<Extract<RoomId, 'casa_principal' | 'celeiro' | 'estabulos' | 'moinho' | 'plantacoes' | 'pomar' | 'poco' | 'lago'>, RoomDefinition> = {
  casa_principal: { id: 'casa_principal', name: 'Casa principal', questName: 'Preparar a casa para a colheita', minigameTitle: 'Organizar os mantimentos', minigameDescription: 'Separe os mantimentos nas prateleiras corretas.', requiredItem: null, lockedBy: null, pickupItems: ['saco_sementes'], assassinPickupItems: ['ferradura'], color: '#ead8b7', description: 'A casa central da propriedade, com cozinha e varanda.' },
  celeiro: { id: 'celeiro', name: 'Celeiro', questName: 'Organizar a produção', minigameTitle: 'Separar os produtos', minigameDescription: 'Organize os produtos da fazenda por categoria.', requiredItem: null, lockedBy: null, pickupItems: ['ovo_dourado', 'leite_fresco'], assassinPickupItems: [], color: '#b9824b', description: 'Celeiro de madeira com feno, ferramentas e caixas.' },
  estabulos: { id: 'estabulos', name: 'Estábulos', questName: 'Verificar os animais', minigameTitle: 'Conferir os animais', minigameDescription: 'Confira os animais e marque os cuidados pendentes.', requiredItem: null, lockedBy: null, pickupItems: ['ferradura', 'leite_fresco'], assassinPickupItems: [], color: '#9a704c', description: 'Baias dos cavalos e área de cuidados dos animais.' },
  moinho: { id: 'moinho', name: 'Moinho', questName: 'Reabastecer o moinho', minigameTitle: 'Ajustar as engrenagens', minigameDescription: 'Ajuste as engrenagens para o moinho voltar a funcionar.', requiredItem: 'saco_sementes', lockedBy: null, pickupItems: ['saco_sementes'], assassinPickupItems: [], color: '#c6a36b', description: 'Moinho antigo usado para processar os grãos.' },
  plantacoes: { id: 'plantacoes', name: 'Plantações', questName: 'Plantar e regar sementes', minigameTitle: 'Sequência de plantio', minigameDescription: 'Plante as sementes nos canteiros indicados e regue a terra.', requiredItem: 'saco_sementes', lockedBy: null, pickupItems: ['regador', 'foice'], assassinPickupItems: [], color: '#73934d', description: 'Canteiros de cultivo e campos de grãos.' },
  pomar: { id: 'pomar', name: 'Pomar', questName: 'Colher as maçãs', minigameTitle: 'Colheita no ponto', minigameDescription: 'Colha as frutas maduras sem misturá-las às verdes.', requiredItem: null, lockedBy: null, pickupItems: ['maca'], assassinPickupItems: [], color: '#8a9b50', description: 'Árvores frutíferas e cestos de colheita.' },
  poco: { id: 'poco', name: 'Poço', questName: 'Investigar o poço', minigameTitle: 'Conferir o mecanismo', minigameDescription: 'Verifique o mecanismo e registre o nível da água.', requiredItem: null, lockedBy: null, pickupItems: ['regador'], assassinPickupItems: [], color: '#78909c', description: 'Poço de pedra no centro do pátio.' },
  lago: { id: 'lago', name: 'Lago', questName: 'Coletar água para a fazenda', minigameTitle: 'Encher os recipientes', minigameDescription: 'Encha os recipientes até a marca indicada.', requiredItem: 'regador', lockedBy: null, pickupItems: ['regador'], assassinPickupItems: [], color: '#5b9bb0', description: 'Lago natural com pequeno píer e margem gramada.' },
};
export const FARM_ROOM_LIST: RoomDefinition[] = Object.values(FARM_ROOMS);
export const ROOM_LIST: RoomDefinition[] = OFFICE_ROOM_LIST;
export const getRoomsForMode = (mode: GameMode): RoomDefinition[] => mode === 'fazenda' ? FARM_ROOM_LIST : OFFICE_ROOM_LIST;
export const getRoomDefinitionsForMode = (mode: GameMode): Record<string, RoomDefinition> => Object.fromEntries(getRoomsForMode(mode).map((room) => [room.id, room]));


export const ITEMS: Record<ItemId, ItemDefinition> = {
  cracha_mestre: {
    id: 'cracha_mestre',
    name: 'Crachá mestre',
    category: 'Chave',
    effect: 'Abre a Diretoria',
  },
  chave_arquivo: {
    id: 'chave_arquivo',
    name: 'Chave do arquivo',
    category: 'Chave',
    effect: 'Abre o Arquivo',
  },
  pendrive: {
    id: 'pendrive',
    name: 'Pendrive',
    category: 'Chave',
    effect: 'Serve às quests de TI e Reunião',
  },
  po_cafe: {
    id: 'po_cafe',
    name: 'Pó de café',
    category: 'Quest',
    effect: 'Libera a quest da Copa',
  },
  atestado: {
    id: 'atestado',
    name: 'Atestado',
    category: 'Quest',
    effect: 'Libera a quest do RH',
  },
  grampeador_turbinado: {
    id: 'grampeador_turbinado',
    name: 'Grampeador turbinado',
    category: 'Assassino',
    effect: 'Necessário para atacar; o assassino começa com ele',
    disguiseName: 'Grampeador comum',
  },
  disjuntor: {
    id: 'disjuntor',
    name: 'Disjuntor',
    category: 'Assassino',
    effect: '1 vez por partida: apaga as luzes e anula as testemunhas',
    disguiseName: 'Pilha alcalina',
  },
  cracha_clonado: {
    id: 'cracha_clonado',
    name: 'Crachá clonado',
    category: 'Assassino',
    effect: '1 vez: falsifica o resultado de uma verificação',
    disguiseName: 'Crachá de visitante',
  },
  saco_sementes: { id: 'saco_sementes', name: 'Saco de sementes', category: 'Quest', effect: 'Necessário para plantar e abastecer o moinho' },
  leite_fresco: { id: 'leite_fresco', name: 'Leite fresco', category: 'Quest', effect: 'Produto coletado nos estábulos' },
  ovo_dourado: { id: 'ovo_dourado', name: 'Ovo dourado', category: 'Quest', effect: 'Produto raro encontrado no celeiro' },
  maca: { id: 'maca', name: 'Maçã', category: 'Quest', effect: 'Fruta coletada no pomar' },
  foice: { id: 'foice', name: 'Foice', category: 'Chave', effect: 'Ferramenta usada nas plantações' },
  regador: { id: 'regador', name: 'Regador', category: 'Chave', effect: 'Usado para regar e coletar água' },
  ferradura: { id: 'ferradura', name: 'Ferradura', category: 'Quest', effect: 'Item encontrado na área dos animais' },
};

export const CARDS: Record<CardType, CardDefinition> = {
  em_branco: {
    type: 'em_branco',
    name: 'Em branco',
    description: 'Escreve uma pergunta a um jogador, que responde em voz alta diante de todos.',
  },
  verificar_item: {
    type: 'verificar_item',
    name: 'Verificar item',
    description: 'Escolhe um jogador e um item; só quem usou vê se ele tem.',
  },
  questionar: {
    type: 'questionar',
    name: 'Questionar',
    description: 'O alvo precisa dizer onde estava e com quem, em 30 s.',
  },
  camera_seguranca: {
    type: 'camera_seguranca',
    name: 'Câmera de segurança',
    description: 'Revela quantas pessoas estiveram em um cômodo.',
  },
  silencio_estagiario: {
    type: 'silencio_estagiario',
    name: 'Silêncio, estagiário',
    description: 'O alvo não pode falar por 30 s.',
  },
};

export const CARD_POOL: CardType[] = [
  'em_branco',
  'verificar_item',
  'questionar',
  'camera_seguranca',
  'silencio_estagiario',
];

export const CORPORATE_EUPHEMISMS = [
  'foi convidado(a) a desligar o crachá em definitivo.',
  'entrou em licença sabática não remunerada por tempo indeterminado.',
  'recebeu promoção para o departamento de nuvem sem Wi-Fi.',
  'teve seu acesso ao cafezinho revogado permanentemente.',
];

export function getRoleDistribution(playerCount: number): {
  assassins: number;
  detective: number;
  doctor: number;
} {
  if (playerCount >= 10) {
    return { assassins: 2, detective: 1, doctor: 1 };
  }
  return { assassins: 1, detective: 1, doctor: 1 };
}
