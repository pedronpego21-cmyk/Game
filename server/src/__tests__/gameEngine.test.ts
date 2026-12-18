import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { AVATAR_LIST } from '../../../shared/types.js';
import { GameRoom } from '../gameEngine.js';
import { getRoleDistribution } from '../gameData.js';

type RoomInternals = {
  startVotacao: () => void;
  finishGame: (winner: 'employees' | 'assassins', reason: string) => void;
  questsDoneByPlayer: Map<string, number>;
};
const internals = (room: GameRoom) => room as unknown as RoomInternals;

const activeRooms: GameRoom[] = [];

function createTestRoom(): GameRoom {
  const room = new GameRoom('TEST', 'http://localhost:5173', () => {});
  activeRooms.push(room);
  return room;
}

function addPlayers(room: GameRoom, count: number): { id: string; token: string }[] {
  const res: { id: string; token: string }[] = [];
  for (let i = 0; i < count; i++) {
    const av = AVATAR_LIST[i % AVATAR_LIST.length].id;
    const joined = room.joinPlayer(`Jogador ${i + 1}`, av);
    assert.equal(joined.ok, true);
    if (joined.ok) {
      res.push({ id: joined.playerId, token: joined.playerToken });
    }
  }
  return res;
}

afterEach(() => {
  while (activeRooms.length > 0) {
    activeRooms.pop()?.destroy();
  }
});

describe('GameRoom - Reunião da Firma', () => {
  it('rejeita iniciar partida com menos de 6 jogadores e distribui papéis corretamente com 6 e 10 jogadores', () => {
    const room6 = createTestRoom();
    const p5 = addPlayers(room6, 5);
    const failStart = room6.startGame(p5[0].id);
    assert.equal(failStart.ok, false);

    const extra = room6.joinPlayer('Jogador 6', 'avatar_6');
    assert.equal(extra.ok, true);
    const okStart = room6.startGame(p5[0].id);
    assert.equal(okStart.ok, true);
    assert.equal(room6.phase, 'trailer');
    assert.equal(room6.getPlayerState(p5[0].id)?.role, null);

    assert.equal(room6.skipTrailer(p5[0].id).ok, true);
    assert.equal(room6.phase, 'roles');
    assert.notEqual(room6.getPlayerState(p5[0].id)?.role, null);

    const roles6 = room6.players.map((p) => p.role);
    assert.equal(roles6.filter((r) => r === 'assassin').length, 1);
    assert.equal(roles6.filter((r) => r === 'detective').length, 1);
    assert.equal(roles6.filter((r) => r === 'doctor').length, 1);
    assert.equal(roles6.filter((r) => r === 'employee').length, 3);

    const room10 = createTestRoom();
    const p10 = addPlayers(room10, 10);
    assert.equal(room10.startGame(p10[0].id).ok, true);
    const roles10 = room10.players.map((p) => p.role);
    assert.equal(roles10.filter((r) => r === 'assassin').length, 2);
    assert.equal(roles10.filter((r) => r === 'detective').length, 1);
    assert.equal(roles10.filter((r) => r === 'doctor').length, 1);
    assert.equal(roles10.filter((r) => r === 'employee').length, 6);
  });

  it('permite reconexão via playerToken mantendo o mesmo jogador e não vaza papéis na TV', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);

    const tvState = room.getTvState();
    assert.equal(tvState.revealedRoles, null);

    room.disconnectPlayer(players[2].id);
    assert.equal(room.getPlayerState(players[2].id)?.self.connected, false);

    const reconn = room.joinPlayer('Outro Nome', 'avatar_3', players[2].token);
    assert.equal(reconn.ok, true);
    if (reconn.ok) {
      assert.equal(reconn.playerId, players[2].id);
      assert.equal(room.getPlayerState(players[2].id)?.self.connected, true);
    }
  });

  it('bloqueia salas trancadas para funcionários sem chave, mas libera para assassinos', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.startRoundExpediente();

    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const employee = room.players.find((p) => p.role === 'employee')!;

    assert.equal(room.selectRoom(employee.id, 'diretoria').ok, false);
    assert.equal(room.selectRoom(assassin.id, 'diretoria').ok, true);

    assert.equal(room.selectRoom(employee.id, 'rh').ok, true);
    assert.equal(room.pickupItem(employee.id, 'cracha_mestre').ok, true);
    assert.equal(room.selectRoom(employee.id, 'diretoria').ok, true);
  });

  it('respeita regras do Médico (sem repetir, 1x si mesmo) e salva vítima de ataque', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.startRoundExpediente();

    const doctor = room.players.find((p) => p.role === 'doctor')!;
    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const victim = room.players.find((p) => p.role === 'employee')!;

    assert.equal(room.doctorProtect(doctor.id, victim.id).ok, true);
    room.selectRoom(assassin.id, 'recepcao');
    room.selectRoom(victim.id, 'recepcao');

    // Avança para Ataque marcando todos prontos
    for (const p of room.players) {
      room.markReadyExpediente(p.id);
    }
    assert.equal(room.phase, 'ataque');
    assert.equal(room.performAttack(assassin.id, victim.id).ok, true);

    // Força resolução do ataque via método privado para teste determinístico
    (room as unknown as { resolveAtaqueAndStartPlantao: () => void }).resolveAtaqueAndStartPlantao();
    assert.equal(room.phase, 'plantao');
    assert.equal(victim.alive, true);
    assert.equal(room.plantao?.savedByDoctor, true);

    // Próxima rodada: médico não pode repetir victim
    room.startRoundExpediente();
    assert.equal(room.doctorProtect(doctor.id, victim.id).ok, false);
    // Médico pode proteger a si mesmo 1 vez
    assert.equal(room.doctorProtect(doctor.id, doctor.id).ok, true);
  });

  it('anula testemunhas com Disjuntor e garante vitória por quests mesmo com fantasma', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.startRoundExpediente();

    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const emp1 = room.players.filter((p) => p.role === 'employee')[0];
    const emp2 = room.players.filter((p) => p.role === 'employee')[1];

    room.selectRoom(assassin.id, 'ti');
    assert.equal(room.pickupItem(assassin.id, 'disjuntor').ok, true);
    assert.equal(room.useDisjuntor(assassin.id).ok, true);
    room.selectRoom(emp1.id, 'ti');
    room.selectRoom(emp2.id, 'ti');

    for (const p of room.players) {
      room.markReadyExpediente(p.id);
    }
    assert.equal(room.performAttack(assassin.id, emp1.id).ok, true);
    (room as unknown as { resolveAtaqueAndStartPlantao: () => void }).resolveAtaqueAndStartPlantao();

    assert.equal(emp1.alive, false);
    // Testemunha emp2 NÃO recebe pista por causa do Disjuntor
    assert.equal(room.getPlayerState(emp2.id)?.witnessClue, null);

    // Fantasma emp1 ainda pode entrar e completar quests até bater questGoal
    room.startRoundExpediente();
    let safety = 0;
    while (room.phase !== 'fim' && safety < 30) {
      safety++;
      const q = emp1.quests.find((qt) => !qt.completed)!;
      room.selectRoom(emp1.id, q.roomId);
      assert.equal(room.completeQuest(emp1.id, q.id).ok, true);
    }
    assert.equal(room.phase, 'fim');
    assert.equal(room.winner, 'employees');
  });

  it('suporta Crachá clonado na verificação e visão real no interrogatório do Detetive', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.startRoundExpediente();

    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const detective = room.players.find((p) => p.role === 'detective')!;
    const employee = room.players.find((p) => p.role === 'employee')!;

    room.selectRoom(assassin.id, 'recepcao');
    assert.equal(room.pickupItem(assassin.id, 'cracha_clonado').ok, true);
    assert.equal(room.toggleClonedBadge(assassin.id).ok, true);

    // Detetive interroga o assassino e vê itens reais sem disfarce
    assert.equal(room.interrogatePlayer(detective.id, assassin.id).ok, true);
    const detState = room.getPlayerState(detective.id)!;
    assert.ok(detState.interrogationResult?.realInventory.includes('grampeador_turbinado'));
    assert.ok(detState.interrogationResult?.realInventory.includes('cracha_clonado'));

    // Vai para reunião e employee usa carta Verificar item
    (room as unknown as { finalizeAlibiAndStartReuniao: () => void }).finalizeAlibiAndStartReuniao();
    employee.cards = [{ id: 'test_verify', type: 'verificar_item' }];
    const playRes = room.playCard(employee.id, 'test_verify', {
      targetPlayerId: assassin.id,
      itemId: 'pendrive',
    });
    assert.equal(playRes.ok, true);
    // Por causa do Crachá clonado armado, o resultado aparece como TEM (true) mesmo sem pendrive
    const empVerify = room.getPlayerState(employee.id)!.verifyResults[0];
    assert.equal(empVerify.hasItem, true);
    assert.equal(assassin.clonedBadgeUsed, true);
    // TV não recebe o resultado privado
    assert.equal(room.getTvState().interrogationAnnouncedRound, room.round);
  });

  it('resolve votação com empate/pular sem demitir e vitória ao demitir assassino', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.startRoundExpediente();

    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const employees = room.players.filter((p) => p.role !== 'assassin');

    // Vai para votação
    (room as unknown as { startVotacao: () => void }).startVotacao();
    // Empate 3x3
    room.castVote(players[0].id, employees[0].id);
    room.castVote(players[1].id, employees[0].id);
    room.castVote(players[2].id, employees[0].id);
    room.castVote(players[3].id, assassin.id);
    room.castVote(players[4].id, assassin.id);
    room.castVote(players[5].id, assassin.id);

    assert.equal(room.voteResult?.wasTieOrSkip, true);
    assert.equal(assassin.alive, true);
    assert.equal(employees[0].alive, true);

    // Nova votação demitindo o assassino
    (room as unknown as { startVotacao: () => void }).startVotacao();
    for (const p of room.players) {
      room.castVote(p.id, assassin.id);
    }
    assert.equal(room.voteResult?.firedPlayerId, assassin.id);
    assert.equal(room.voteResult?.revealedRole, 'assassin');
    assert.equal(assassin.alive, false);
  });

  it('trava avatar escolhido no lobby, libera ao sair e registra relatórios e tempos mínimos de 30s', () => {
    const room = createTestRoom();
    const first = room.joinPlayer('Ana', 'avatar_4');
    assert.equal(first.ok, true);
    if (!first.ok) return;

    // Outro jogador não pode escolher avatar_4 enquanto Ana está na sala
    const dup = room.joinPlayer('Bia', 'avatar_4');
    assert.equal(dup.ok, false);

    // Bia escolhe avatar_5
    const second = room.joinPlayer('Bia', 'avatar_5');
    assert.equal(second.ok, true);
    assert.equal(room.getLobbyMeta().takenAvatars.length, 2);

    // Ana sai do lobby e avatar_4 fica livre novamente
    assert.equal(room.leaveLobby(first.playerId).ok, true);
    const retry = room.joinPlayer('Carlos', 'avatar_4');
    assert.equal(retry.ok, true);

    // Tempo mínimo 30s e presets 60/90+
    room.updateRulesFromTv({ expedienteSeconds: 10, reuniaoSeconds: 90, votacaoSeconds: 60 });
    assert.equal(room.rules.expedienteSeconds, 30);
    assert.equal(room.rules.reuniaoSeconds, 90);
    assert.equal(room.rules.votacaoSeconds, 60);

    // Completa com bots (avatares únicos) usando o novo anfitrião (Bia) e inicia
    if (!second.ok) return;
    room.addBots(second.playerId, 6);
    const uniqueAvatars = new Set(room.players.map((p) => p.avatar));
    assert.equal(uniqueAvatars.size, 6);

    room.startGame(second.playerId);
    room.skipTrailer(second.playerId);
    room.startRoundExpediente();

    const target = room.players[2];
    const repRes = room.addReport(second.playerId, target.id, 'suspeito', 'Saiu rápido da Diretoria');
    assert.equal(repRes.ok, true);
    assert.equal(room.getTvState().reports.length, 1);
    assert.equal(room.getTvState().reports[0].targetName, target.name);

    // Chat secreto dos assassinos funciona entre múltiplos assassinos ou solo
    const assassin = room.players.find((p) => p.role === 'assassin')!;
    assert.equal(room.sendAssassinChat(assassin.id, 'Foco na Sala de TI').ok, true);
    assert.equal(room.getPlayerState(assassin.id)?.assassinChat.length, 1);
  });

  it('escala o número de assassinos com o tamanho da sala (6-9: 1, 10-13: 2, 14-16: 3)', () => {
    for (const n of [6, 7, 8, 9]) assert.equal(getRoleDistribution(n).assassins, 1, `${n} jogadores`);
    for (const n of [10, 11, 12, 13]) assert.equal(getRoleDistribution(n).assassins, 2, `${n} jogadores`);
    for (const n of [14, 15, 16]) assert.equal(getRoleDistribution(n).assassins, 3, `${n} jogadores`);

    const room = createTestRoom();
    const players = addPlayers(room, 14);
    assert.equal(room.startGame(players[0].id).ok, true);
    room.skipTrailer(players[0].id);
    assert.equal(room.players.filter((p) => p.role === 'assassin').length, 3);
  });

  it('revanche mantém todos na sala, reembaralha papéis e pula o trailer', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    const hostId = players[0].id;
    room.startGame(hostId);
    room.skipTrailer(hostId);
    room.startRoundExpediente();

    // Só vale ao final da partida
    assert.equal(room.rematch(hostId).ok, false);

    internals(room).finishGame('assassins', 'teste');
    assert.equal(room.phase, 'fim');

    // Só o anfitrião pode pedir pelo celular
    assert.equal(room.rematch(players[1].id).ok, false);

    const idsBefore = room.players.map((p) => p.id).sort();
    room.players[2].alive = false;
    assert.equal(room.rematch(hostId).ok, true);

    assert.equal(room.phase, 'roles');
    assert.deepEqual(room.players.map((p) => p.id).sort(), idsBefore);
    assert.equal(room.players.every((p) => p.alive), true);
    assert.equal(room.players.every((p) => p.role !== null), true);
    assert.equal(room.players.filter((p) => p.role === 'assassin').length, 1);
    assert.equal(room.winner, null);
    assert.equal(room.getTvState().stats, null);
    assert.equal(room.round, 0);

    // A revanche pela TV também funciona ao final da nova partida
    internals(room).finishGame('employees', 'teste 2');
    assert.equal(room.rematchFromTv().ok, true);
    assert.equal(room.phase, 'roles');
  });

  it('fantasmas cochicham e assombram uma vez por rodada', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.skipTrailer(players[0].id);
    room.startRoundExpediente();

    const ghost = room.players[0];
    const living = room.players[1];
    const otherGhost = room.players[2];
    ghost.alive = false;
    otherGhost.alive = false;

    assert.equal(room.getPlayerState(living.id)!.ghostPowers.isGhost, false);
    assert.deepEqual(
      { w: room.getPlayerState(ghost.id)!.ghostPowers.canWhisper, h: room.getPlayerState(ghost.id)!.ghostPowers.canHaunt },
      { w: true, h: true }
    );

    // Vivos não usam poderes de fantasma
    assert.equal(room.ghostWhisper(living.id, room.players[3].id, 'oi').ok, false);
    assert.equal(room.ghostHaunt(living.id, 'copa').ok, false);

    // Validações do cochicho
    assert.equal(room.ghostWhisper(ghost.id, living.id, '   ').ok, false);
    assert.equal(room.ghostWhisper(ghost.id, otherGhost.id, 'psiu').ok, false);

    assert.equal(room.ghostWhisper(ghost.id, living.id, 'Desconfie de quem sumiu da Copa').ok, true);
    const received = room.getPlayerState(living.id)!.ghostWhispers;
    assert.equal(received.length, 1);
    assert.equal(received[0].text, 'Desconfie de quem sumiu da Copa');
    // Anônimo: o estado não expõe quem cochichou
    assert.equal(Object.keys(received[0]).includes('ghostId'), false);
    assert.equal(room.ghostWhisper(ghost.id, living.id, 'de novo').ok, false);

    // Texto longo é cortado em 80 caracteres
    assert.equal(room.ghostWhisper(otherGhost.id, living.id, 'x'.repeat(200)).ok, true);
    assert.equal(room.getPlayerState(living.id)!.ghostWhispers[1].text.length, 80);

    assert.equal(room.ghostHaunt(ghost.id, 'copa').ok, true);
    assert.equal(room.ghostHaunt(ghost.id, 'ti').ok, false);
    assert.deepEqual(room.getTvState().hauntedRooms, ['copa']);
    assert.deepEqual(room.getPlayerState(living.id)!.hauntedRooms, ['copa']);

    // Nova rodada renova os poderes e limpa os cômodos assombrados
    room.startRoundExpediente();
    assert.equal(room.getPlayerState(ghost.id)!.ghostPowers.canWhisper, true);
    assert.equal(room.getPlayerState(ghost.id)!.ghostPowers.canHaunt, true);
    assert.deepEqual(room.getTvState().hauntedRooms, []);
    // Cochichos já recebidos continuam visíveis
    assert.equal(room.getPlayerState(living.id)!.ghostWhispers.length, 2);
  });

  it('estatísticas da noite: mentiroso, olho clínico, injustiçado e MVP de quests', () => {
    const room = createTestRoom();
    const players = addPlayers(room, 6);
    room.startGame(players[0].id);
    room.skipTrailer(players[0].id);
    room.startRoundExpediente();

    // Estatísticas só aparecem no fim
    assert.equal(room.getTvState().stats, null);

    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const [e0, e1, e2, e3, e4] = room.players.filter((p) => p.role !== 'assassin');

    internals(room).startVotacao();
    room.castVote(e0.id, assassin.id);
    room.castVote(e1.id, assassin.id);
    room.castVote(e2.id, assassin.id);
    room.castVote(e3.id, e4.id);
    room.castVote(e4.id, e3.id);
    room.castVote(assassin.id, e3.id);
    assert.equal(room.voteResult?.firedPlayerId, assassin.id);

    internals(room).questsDoneByPlayer.set(e4.id, 2);
    internals(room).finishGame('employees', 'teste');

    const stats = room.getTvState().stats!;
    assert.notEqual(stats, null);
    assert.equal(stats.votingRounds, 1);

    assert.equal(stats.bestLiar?.playerId, assassin.id);
    assert.equal(stats.bestLiar?.value, 3);

    assert.equal(stats.sharpestEye?.value, 1);
    assert.equal([e0.id, e1.id, e2.id].includes(stats.sharpestEye!.playerId), true);

    assert.equal(stats.unjustlyVoted?.playerId, e3.id);
    assert.equal(stats.unjustlyVoted?.value, 2);

    assert.equal(stats.questMvp?.playerId, e4.id);
    assert.equal(stats.questMvp?.value, 2);

    // Mesmas estatísticas chegam aos celulares
    assert.deepEqual(room.getPlayerState(e0.id)!.stats, stats);
  });
});
