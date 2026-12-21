import type {
  AvatarId,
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
  mode: 'classico',
  revealRoleOnVote: true,
  playIntroTrailer: true,
  expedienteSeconds: 90,
  ataqueSeconds: 15,
  alibiSeconds: 60,
  reuniaoSeconds: 300,
  votacaoSeconds: 30,
};

export const ROOMS: Record<RoomId, RoomDefinition> = {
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

export const ROOM_LIST: RoomDefinition[] = Object.values(ROOMS);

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

export const SINGLE_ROOM_CARD_POOL: CardType[] = ['questionar', 'silencio_estagiario'];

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
  // 6–8 jogadores: 1 assassino • 9–12: 2 assassinos • 13–16: 3 assassinos
  // (antes: 1 até 9 e só 2 de 10 a 16 — grupos grandes ficavam muito favoráveis aos funcionários)
  if (playerCount >= 13) {
    return { assassins: 3, detective: 1, doctor: 1 };
  }
  if (playerCount >= 9) {
    return { assassins: 2, detective: 1, doctor: 1 };
  }
  return { assassins: 1, detective: 1, doctor: 1 };
}

// ==================== MODO MISTÉRIO (estilo "Morto Não Fala") ====================

/** Segredos pessoais: todo mundo tem algo a esconder, então inocentes também mentem. */
export const MYSTERY_SECRETS: string[] = [
  'Você usou o cartão corporativo para pagar um fim de semana inteiro de spa.',
  'Foi você quem derrubou café no servidor e culpou o estagiário.',
  'Você manda currículo para a concorrência toda semana.',
  'Você nunca leu um e-mail do RH. Nunca.',
  'Você está namorando em segredo com alguém do escritório.',
  'Você inventou metade do seu currículo, inclusive o MBA.',
  'Você dorme escondido na sala de reuniões depois do almoço.',
  'Você pegou o último pote de café e disse que acabou.',
  'Você vazou a data da festa surpresa de propósito só para atrapalhar.',
  'Você assina os relatórios do chefe quando ele esquece.',
  'Você já ouviu a conversa privada da diretoria pelo ar-condicionado.',
  'Você nunca teve férias aprovadas, mas viajou mesmo assim.',
  'Você pegou emprestado o carro do gerente sem pedir.',
  'Você apagou, por engano, o arquivo mais importante do trimestre.',
  'Você guarda um bilhete ameaçador que ninguém sabe que existe.',
  'Você deve dinheiro para pelo menos três colegas.',
  'Você fingiu estar doente para fugir da reunião de segunda.',
  'Você tem um segundo emprego e ninguém pode saber.',
  'Você escreveu o apelido ofensivo do chefe que viralizou no grupo.',
  'Você esteve na sala da diretoria à noite, quando não devia.',
];

/** Perguntas do interrogatório sorteado que abre a Reunião. */
export const MYSTERY_QUESTIONS: string[] = [
  'Onde você estava quando o corpo foi encontrado e quem pode confirmar?',
  'Qual foi a última coisa que você viu a vítima fazendo?',
  'Quem aqui você acha que tem o motivo mais forte e por quê?',
  'Você tem algum segredo que a vítima conhecia? Responda olhando nos olhos de todos.',
  'Por que você ficou tão quieto(a) nos últimos minutos?',
  'Quem você viu perto da vítima antes de tudo acontecer?',
  'Se você fosse o assassino, como teria feito isso?',
  'Qual foi a última conversa que você teve com a vítima?',
  'Você confia em quem está sentado ao seu lado? Por quê?',
  'O que você estava fazendo exatamente na hora do crime?',
];

/** Abertura dramática do narrador na cena do crime. */
export const MYSTERY_NARRATOR_LINES: string[] = [
  'A luz piscou, alguém gritou… e quando acendeu, o silêncio disse tudo. Entre vocês, há um assassino.',
  'Ninguém saiu da sala, ninguém entrou. Isso só significa uma coisa: o culpado ainda está aqui.',
  'O café esfriou, o relógio parou e um corpo apareceu. Todos nesta sala têm algo a esconder.',
  'Quem sorriu demais? Quem falou de menos? Cada olhar agora vale uma acusação.',
  'A mansão guarda segredos, e alguém acaba de pagar caro por conhecer um deles.',
];

export const MYSTERY_CARD_POOL: CardType[] = ['questionar', 'silencio_estagiario'];
