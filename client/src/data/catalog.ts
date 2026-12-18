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

  casa_principal: { id: 'casa_principal', name: 'Casa principal', questName: 'Preparar a casa para a colheita', minigameTitle: 'Organizar os mantimentos', minigameDescription: 'Separe os mantimentos nas prateleiras corretas.', requiredItem: null, lockedBy: null, pickupItems: ['saco_sementes'], assassinPickupItems: ['ferradura'], color: '#ead8b7', description: 'A casa central da propriedade, com cozinha e varanda.' },
  celeiro: { id: 'celeiro', name: 'Celeiro', questName: 'Organizar a produção', minigameTitle: 'Separar os produtos', minigameDescription: 'Organize os produtos da fazenda por categoria.', requiredItem: null, lockedBy: null, pickupItems: ['ovo_dourado', 'leite_fresco'], assassinPickupItems: [], color: '#b9824b', description: 'Celeiro de madeira com feno, ferramentas e caixas.' },
  estabulos: { id: 'estabulos', name: 'Estábulos', questName: 'Verificar os animais', minigameTitle: 'Conferir os animais', minigameDescription: 'Confira os animais e marque os cuidados pendentes.', requiredItem: null, lockedBy: null, pickupItems: ['ferradura', 'leite_fresco'], assassinPickupItems: [], color: '#9a704c', description: 'Baias dos cavalos e área de cuidados dos animais.' },
  moinho: { id: 'moinho', name: 'Moinho', questName: 'Reabastecer o moinho', minigameTitle: 'Ajustar as engrenagens', minigameDescription: 'Ajuste as engrenagens para o moinho voltar a funcionar.', requiredItem: 'saco_sementes', lockedBy: null, pickupItems: ['saco_sementes'], assassinPickupItems: [], color: '#c6a36b', description: 'Moinho antigo usado para processar os grãos.' },
  plantacoes: { id: 'plantacoes', name: 'Plantações', questName: 'Plantar e regar sementes', minigameTitle: 'Sequência de plantio', minigameDescription: 'Plante as sementes nos canteiros indicados e regue a terra.', requiredItem: 'saco_sementes', lockedBy: null, pickupItems: ['regador', 'foice'], assassinPickupItems: [], color: '#73934d', description: 'Canteiros de cultivo e campos de grãos.' },
  pomar: { id: 'pomar', name: 'Pomar', questName: 'Colher as maçãs', minigameTitle: 'Colheita no ponto', minigameDescription: 'Colha as frutas maduras sem misturá-las às verdes.', requiredItem: null, lockedBy: null, pickupItems: ['maca'], assassinPickupItems: [], color: '#8a9b50', description: 'Árvores frutíferas e cestos de colheita.' },
  poco: { id: 'poco', name: 'Poço', questName: 'Investigar o poço', minigameTitle: 'Conferir o mecanismo', minigameDescription: 'Verifique o mecanismo e registre o nível da água.', requiredItem: null, lockedBy: null, pickupItems: ['regador'], assassinPickupItems: [], color: '#78909c', description: 'Poço de pedra no centro do pátio.' },
  lago: { id: 'lago', name: 'Lago', questName: 'Coletar água para a fazenda', minigameTitle: 'Encher os recipientes', minigameDescription: 'Encha os recipientes até a marca indicada.', requiredItem: 'regador', lockedBy: null, pickupItems: ['regador'], assassinPickupItems: [], color: '#5b9bb0', description: 'Lago natural com pequeno píer e margem gramada.' },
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
  saco_sementes: { id: 'saco_sementes', name: 'Saco de sementes', category: 'Quest', effect: 'Necessário para plantar e abastecer o moinho' },
  leite_fresco: { id: 'leite_fresco', name: 'Leite fresco', category: 'Quest', effect: 'Produto coletado nos estábulos' },
  ovo_dourado: { id: 'ovo_dourado', name: 'Ovo dourado', category: 'Quest', effect: 'Produto raro encontrado no celeiro' },
  maca: { id: 'maca', name: 'Maçã', category: 'Quest', effect: 'Fruta coletada no pomar' },
  foice: { id: 'foice', name: 'Foice', category: 'Chave', effect: 'Ferramenta usada nas plantações' },
  regador: { id: 'regador', name: 'Regador', category: 'Chave', effect: 'Usado para regar e coletar água' },
  ferradura: { id: 'ferradura', name: 'Ferradura', category: 'Quest', effect: 'Item encontrado na área dos animais' },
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
