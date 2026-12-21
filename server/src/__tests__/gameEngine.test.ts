import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { AVATAR_LIST } from '../../../shared/types.js';
import { GameRoom } from '../gameEngine.js';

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
});

describe('Equilíbrio, fantasmas e estatísticas', () => {
  it('distribui 1/2/3 assassinos conforme o número de jogadores', () => {
    const expected: Record<number, number> = { 6: 1, 8: 1, 9: 2, 12: 2, 13: 3, 16: 3 };
    for (const [count, assassins] of Object.entries(expected)) {
      const room = createTestRoom();
      const ps = addPlayers(room, Number(count));
      assert.equal(room.startGame(ps[0].id).ok, true);
      room.skipTrailer(ps[0].id);
      assert.equal(room.players.filter((p) => p.role === 'assassin').length, assassins, `${count} jogadores`);
    }
  });

  it('fantasma sussurra/assombra uma vez por rodada e só fantasmas podem', () => {
    const room = createTestRoom();
    const ps = addPlayers(room, 6);
    room.startGame(ps[0].id);
    room.skipTrailer(ps[0].id);
    room.startRoundExpediente();

    const [ghost, living, other] = room.players;
    // vivo não pode
    assert.equal(room.ghostWhisper(ghost.id, living.id, 'copa', 'suspeita').ok, false);
    ghost.alive = false;

    assert.equal(room.ghostWhisper(ghost.id, living.id, 'copa', 'suspeita').ok, true);
    assert.match(room.getPlayerState(living.id)!.ghostWhispers[0].text, /Copa/);
    assert.equal(room.getPlayerState(ghost.id)!.ghostPowerUsed, true);
    // segunda ação na mesma rodada é recusada
    assert.equal(room.ghostHaunt(ghost.id, 'copa').ok, false);

    // nova rodada libera o poder; assombrar avisa quem está no cômodo e a TV
    room.startRoundExpediente();
    other.currentRoomId = 'copa';
    assert.equal(room.ghostHaunt(ghost.id, 'copa').ok, true);
    assert.deepEqual(room.getTvState().hauntedRooms, ['copa']);
    assert.match(room.getPlayerState(other.id)!.ghostWhispers.at(-1)!.text, /arrepio/);
    // sussurro para fantasma é recusado
    room.startRoundExpediente();
    assert.equal(room.ghostWhisper(ghost.id, ghost.id, 'ti', 'segura').ok, false);
  });

  it('gera prêmios da noite apenas no fim do jogo', () => {
    const room = createTestRoom();
    const ps = addPlayers(room, 6);
    room.startGame(ps[0].id);
    room.skipTrailer(ps[0].id);
    assert.deepEqual(room.getTvState().nightAwards, []);
    room.players.find((p) => p.role !== 'assassin')!.questsCompleted = 3;
    (room as unknown as { phase: string }).phase = 'fim';
    const awards = room.getTvState().nightAwards;
    assert.ok(awards.some((a) => a.id === 'funcionario' && a.detail.includes('3')));
  });
});

describe('Modo Sala Única', () => {
  function startSingle(count = 6) {
    const room = createTestRoom();
    const ps = addPlayers(room, count);
    assert.equal(room.updateRules(ps[0].id, { mode: 'sala_unica' }).ok, true);
    assert.equal(room.startGame(ps[0].id).ok, true);
    room.skipTrailer(ps[0].id);
    room.startRoundExpediente();
    return { room, ps };
  }

  it('não tem quests, itens nem detetive/médico, e só dá cartas Questionar/Silêncio', () => {
    const { room } = startSingle(8);
    for (const p of room.players) {
      assert.ok(p.role === 'assassin' || p.role === 'employee');
      assert.equal(p.quests.length, 0);
      for (const c of p.cards) assert.ok(['questionar', 'silencio_estagiario'].includes(c.type));
    }
    assert.equal(room.getTvState().questGoal, 0);
  });

  it('assassino elimina quando quiser, sem cômodo, e inicia o plantão', () => {
    const { room } = startSingle(6);
    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const victim = room.players.find((p) => p.role !== 'assassin')!;
    assert.equal(room.performAttack(victim.id, assassin.id).ok, false);
    assert.equal(room.performAttack(assassin.id, assassin.id).ok, false);
    assert.equal(room.performAttack(assassin.id, victim.id).ok, true);
    assert.equal(room.getTvState().phase, 'plantao');
    assert.equal(room.getTvState().plantao?.victimId, victim.id);
    assert.equal(victim.alive, false);
  });

  it('cartas funcionam no expediente', () => {
    const { room } = startSingle(6);
    const [a, b] = room.players;
    const card = a.cards[0];
    assert.equal(room.playCard(a.id, card.id, { targetPlayerId: b.id }).ok, true);
    assert.equal(room.getTvState().cardEvents.length, 1);
  });

  it('modo clássico continua exigindo fase de ataque', () => {
    const room = createTestRoom();
    const ps = addPlayers(room, 6);
    room.startGame(ps[0].id);
    room.skipTrailer(ps[0].id);
    room.startRoundExpediente();
    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const other = room.players.find((p) => p.role !== 'assassin')!;
    assert.equal(room.performAttack(assassin.id, other.id).ok, false);
  });
});

describe('Modo Mistério', () => {
  function startMystery(count = 8) {
    const room = createTestRoom();
    const ps = addPlayers(room, count);
    assert.equal(room.updateRules(ps[0].id, { mode: 'misterio' }).ok, true);
    assert.equal(room.startGame(ps[0].id).ok, true);
    room.skipTrailer(ps[0].id);
    room.startRoundExpediente();
    return { room, ps };
  }

  it('dá um segredo diferente a cada jogador, visível só para o dono', () => {
    const { room } = startMystery(8);
    const secrets = room.players.map((p) => room.getPlayerState(p.id)!.mySecret);
    for (const s of secrets) assert.ok(typeof s === 'string' && s.length > 0);
    assert.equal(new Set(secrets).size, secrets.length);
  });

  it('não dá segredo nem pista nos outros modos', () => {
    const room = createTestRoom();
    const ps = addPlayers(room, 6);
    assert.equal(room.updateRules(ps[0].id, { mode: 'sala_unica' }).ok, true);
    assert.equal(room.startGame(ps[0].id).ok, true);
    for (const p of room.players) assert.equal(room.getPlayerState(p.id)!.mySecret, null);
  });

  it('após a eliminação, inocentes recebem 3 suspeitos com o assassino e o assassino recebe lista falsa', () => {
    const { room } = startMystery(8);
    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const victim = room.players.find((p) => p.role !== 'assassin')!;
    assert.equal(room.performAttack(assassin.id, victim.id).ok, true);
    for (const p of room.players.filter((x) => x.alive)) {
      const clue = room.getPlayerState(p.id)!.witnessClue;
      assert.ok(clue, `${p.name} deveria ter pista`);
      assert.equal(clue!.suspects.length, 3);
      assert.ok(!clue!.suspects.some((s) => s.id === p.id), 'pista não pode listar o próprio jogador');
      assert.ok(!clue!.suspects.some((s) => s.id === victim.id), 'pista não pode listar a vítima');
      const hasAssassin = clue!.suspects.some((s) => s.id === assassin.id);
      assert.equal(hasAssassin, p.role !== 'assassin');
    }
    assert.equal(room.getTvState().phase, 'plantao');
    assert.ok(room.getTvState().plantao?.headline.includes('sem vida'));
  });

  it('abre a Reunião com um interrogatório sorteado entre dois vivos', () => {
    const { room } = startMystery(8);
    const assassin = room.players.find((p) => p.role === 'assassin')!;
    const victim = room.players.find((p) => p.role !== 'assassin')!;
    room.performAttack(assassin.id, victim.id);
    (room as unknown as { finalizeAlibiAndStartReuniao: () => void }).finalizeAlibiAndStartReuniao();
    const tv = room.getTvState();
    assert.equal(tv.phase, 'reuniao');
    const ev = tv.cardEvents[tv.cardEvents.length - 1];
    assert.equal(ev.type, 'em_branco');
    assert.notEqual(ev.actorId, ev.targetPlayerId);
    assert.ok(ev.questionText && ev.questionText.length > 0);
    assert.notEqual(ev.actorId, victim.id);
    assert.notEqual(ev.targetPlayerId, victim.id);
    assert.ok(tv.activeChallengeTimer);
  });
});
