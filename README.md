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
- **Versão 5 (melhorias de gameplay)**:
  - **Revanche direta**: "Jogar de novo" mantém todos na sala, reembaralha os papéis e pula o trailer (TV e celular do anfitrião); voltar ao lobby continua disponível.
  - **Estatísticas da noite** no fim da partida: quem mentiu melhor, quem mais acertou o assassino, mais votado injustamente e MVP de quests.
  - **Poderes de fantasma**: cochicho anônimo (1x por rodada) e assombrar cômodo (1x por rodada, aparece na TV).
  - **Convite**: WhatsApp, compartilhar e copiar link no lobby (TV e celular).
  - **Equilíbrio de assassinos**: 6–9 jogadores = 1 assassino, 10–13 = 2, 14–16 = 3.
