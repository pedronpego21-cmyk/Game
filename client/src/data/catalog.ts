import { CardDefinition, CardType, ItemDefinition, ItemId, Role, RoomDefinition, RoomId } from '@shared/types';

export const ROOMS_CLIENT: Record<RoomId, RoomDefinition> = {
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
    color: '#171311',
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
    color: '#191312',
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
    color: '#131114',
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
    color: '#181114',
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
    color: '#151312',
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
    color: '#141310',
    description: 'Caixas de sulfite, grampos, toners e itens esquecidos.',
  },
  diretoria: {
    id: 'diretoria',
    name: 'Diretoria',
    questName: 'Carimbar o contrato',
    minigameTitle: 'Tocar no momento certo',
    minigameDescription: 'Acerte a zona vermelha para carimbar o contrato milionário.',
    requiredItem: 'cracha_mestre',
    lockedBy: 'cracha_mestre',
    pickupItems: ['cracha_mestre'],
    assassinPickupItems: ['cracha_clonado'],
    color: '#1e0f11',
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
    color: '#141112',
    description: 'Mesa longa, projetor ligado e quadro branco rabiscado.',
  },
};

export const ROOM_LIST_CLIENT: RoomDefinition[] = Object.values(ROOMS_CLIENT);

export const ITEMS_CLIENT: Record<ItemId, ItemDefinition> = {
  cracha_mestre: { id: 'cracha_mestre', name: 'Crachá mestre', category: 'Chave', effect: 'Abre a Diretoria' },
  chave_arquivo: { id: 'chave_arquivo', name: 'Chave do arquivo', category: 'Chave', effect: 'Abre o Arquivo' },
  pendrive: { id: 'pendrive', name: 'Pendrive', category: 'Chave', effect: 'Quests de TI e Reunião' },
  po_cafe: { id: 'po_cafe', name: 'Pó de café', category: 'Quest', effect: 'Libera quest da Copa' },
  atestado: { id: 'atestado', name: 'Atestado', category: 'Quest', effect: 'Libera quest do RH' },
  grampeador_turbinado: {
    id: 'grampeador_turbinado',
    name: 'Grampeador turbinado',
    category: 'Assassino',
    effect: 'Necessário para atacar',
    disguiseName: 'Grampeador comum',
  },
  disjuntor: {
    id: 'disjuntor',
    name: 'Disjuntor',
    category: 'Assassino',
    effect: '1x: apaga as luzes e anula testemunhas',
    disguiseName: 'Pilha alcalina',
  },
  cracha_clonado: {
    id: 'cracha_clonado',
    name: 'Crachá clonado',
    category: 'Assassino',
    effect: '1x: falsifica uma verificação',
    disguiseName: 'Crachá de visitante',
  },
};

export const NORMAL_ITEMS_CLIENT: ItemId[] = [
  'cracha_mestre',
  'chave_arquivo',
  'pendrive',
  'po_cafe',
  'atestado',
];

export const CARDS_CLIENT: Record<CardType, CardDefinition> = {
  em_branco: {
    type: 'em_branco',
    name: 'Em branco',
    description: 'Escreva uma pergunta para um colega responder em voz alta.',
  },
  verificar_item: {
    type: 'verificar_item',
    name: 'Verificar item',
    description: 'Escolha um colega e um item; só você vê se ele possui.',
  },
  questionar: {
    type: 'questionar',
    name: 'Questionar',
    description: 'O alvo tem 30s para dizer onde estava e com quem.',
  },
  camera_seguranca: {
    type: 'camera_seguranca',
    name: 'Câmera de segurança',
    description: 'Revela quantas pessoas passaram por um cômodo nesta rodada.',
  },
  silencio_estagiario: {
    type: 'silencio_estagiario',
    name: 'Silêncio, estagiário',
    description: 'Proíbe o alvo de falar por 30 segundos.',
  },
};

export const ROLE_INFO: Record<
  Role,
  { title: string; subtitle: string; color: string; bg: string; instructions: string }
> = {
  assassin: {
    title: 'Assassino',
    subtitle: 'Infiltrado na Firma',
    color: '#ef4444',
    bg: '#1c0b0d',
    instructions:
      'Entre em qualquer cômodo sem precisar de chave. Finja quests, disfarce itens, apague as luzes com o Disjuntor e elimine colegas na fase de Ataque até igualar o número dos demais vivos!',
  },
  detective: {
    title: 'Detetive',
    subtitle: 'Auditoria Interna',
    color: '#e6d5b8',
    bg: '#171410',
    instructions:
      'Faça quests com os colegas e use seu poder especial 1 vez por partida para interrogar alguém e ver o inventário REAL sem disfarces!',
  },
  doctor: {
    title: 'Médico',
    subtitle: 'Ambulatório da Firma',
    color: '#f4e8d1',
    bg: '#151210',
    instructions:
      'A cada Expediente, proteja 1 pessoa contra ataques. Você não pode repetir o mesmo protegido em seguida e só pode proteger a si mesmo 1 vez por partida.',
  },
  employee: {
    title: 'Funcionário',
    subtitle: 'Equipe Honesta',
    color: '#d4c09b',
    bg: '#141110',
    instructions:
      'Colete itens nos cômodos, complete suas quests para encher a barra da firma, observe os álibis e use suas cartas na reunião para demitir os assassinos!',
  },
};
