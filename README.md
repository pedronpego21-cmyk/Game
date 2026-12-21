# Reunião da Firma — Project Assassin

Jogo de dedução social em tempo real para **6 a 16 jogadores**, onde a **TV** é o telão do escritório e o **celular** é o controle secreto de cada jogador.

## Como rodar

### Modo produção (recomendado para jogar na TV + celulares no Wi-Fi)
```bash
npm run build
npm start
```
O servidor iniciará na porta `3001` (exibindo o IP da sua rede Wi-Fi no terminal).
1. Abra `http://localhost:3001` no notebook ligado à TV (ou o IP exibido na Smart TV).
2. Clique em **Criar Sala na TV**.
3. Os jogadores escaneiam o **QR Code** no celular (conectados ao mesmo Wi-Fi).

### Modo desenvolvimento
```bash
npm run dev
```
- Frontend Vite: `http://localhost:5173`
- Backend Socket.IO: `http://localhost:3001`

### Testes automatizados
```bash
npm test
```

## O que está implementado (Versões 1 a 4)
- **Versão 1**: Sala com QR code e código de 4 letras, reconexão por token, papéis (Assassino, Detetive, Médico, Funcionário), 8 cômodos, ataque, proteção do médico, reunião e votação com revelação opcional (modo difícil).
- **Versão 2**: 8 minijogos interativos de celular, inventário (máx. 3 itens), trancas em Diretoria/Arquivo, barra de quests da firma (incluindo quests falsas para assassinos e progresso por fantasmas), quadro de álibis e pistas para testemunhas.
- **Versão 3**: Sistema de 5 cartas (`Em branco`, `Verificar item`, `Questionar`, `Câmera de segurança`, `Silêncio, estagiário`), blefe de itens, `Disjuntor`, `Crachá clonado`, chat secreto entre dois assassinos e interrogatório real do Detetive.
- **Versão 4**: Visual cartoon de firma sem sangue, planta ilustrada do escritório, avatares temáticos, efeitos sonoros sintetizados via Web Audio API e opção de **Completar com Bots** no lobby para testes.

## Novidades

- **Equilíbrio de assassinos**: 6–8 jogadores = 1 assassino, 9–12 = 2, 13–16 = 3.
- **Poderes de fantasma**: uma vez por rodada, o fantasma sussurra uma pista a um vivo ("algo estranho" / "parece segura") ou assombra um cômodo.
- **Prêmios da Noite**: estatísticas e prêmios no fim da partida (TV e celular), com compartilhamento por WhatsApp e convite pelo lobby.
- **Animação de demissão**: ficha rasgada, carimbo "DEMITIDO" e crachá que revela o papel.
- **Trilha ambiente** sintetizada com tensão crescente, volumes separados de música e efeitos, modo daltônico e fonte legível (botão ⚙️).

## Modo Sala Única

Escolha no lobby (celular do anfitrião ou TV): **Sala Única**. Sem quests, itens ou cômodos — todos ficam no mesmo escritório. Só há assassinos e funcionários (sem detetive e médico). O assassino pode eliminar qualquer um, a qualquer momento do expediente; o corpo é encontrado na hora e começam o Plantão, a Reunião e a Votação. As cartas são apenas **Questionar** e **Silêncio, estagiário** (1 nova por rodada, até 2 na mão) e podem ser usadas no expediente e na reunião. O modo **Clássico** continua igual.

## Modo Mistério (estilo "Morto Não Fala")

Escolha no lobby: **Mistério**. Usa a base da Sala Única (todos no mesmo escritório, sem quests, só assassinos e funcionários, assassino elimina quando quiser) e acrescenta:

- **Segredo pessoal**: cada jogador recebe um segredo diferente, visível só no próprio celular. Todo mundo tem algo a esconder, então inocentes também mentem.
- **Pista privada com 3 suspeitos**: depois do crime, cada vivo recebe uma lista. Para os inocentes, o assassino está na lista; o assassino recebe uma lista falsa. Compare as listas em voz alta, mas lembre que o assassino pode blefar.
- **Narrador**: a TV abre o Plantão com falas de mistério sobre a cena do crime.
- **Interrogatório sorteado**: a Reunião começa com a TV sorteando uma dupla e uma pergunta, com 40 s para responder diante de todos.
- Cartas **Questionar** e **Silêncio, estagiário** continuam valendo. Debate, votação e vitória seguem as regras de sempre.

