# PL-5-07 — O jogo exportado ganha cerca de rede

- **Estado:** rascunho, aguarda aprovação
- **Pedido:** o jogo exportado roda script que pode ter vindo de outra pessoa e **não tem CSP
  nenhuma**. Um projeto malicioso pode mandar o save, ou o que o jogador digitar, para qualquer
  servidor.
- **Criado em:** 2026-10-21 · **Aprovado em:** — · **Executado em:** —
- **Fase:** **Fase 4**, item de fechamento. **Pré-requisito do plano da HUD** e, obrigatoriamente,
  de qualquer CSS de projeto.
- **Mudança significativa (CLAUDE.md §7):** **Sim** — `electron/**`, segurança, e **reverte uma
  decisão escrita**.
- **Escrito pelo chefe** a partir do parecer do arquiteto de jogos, que o pôs em **primeiro** na
  fila, antes da HUD. Ver §9.

---

## 1. Objetivo e limites

Um jogo exportado deixa de poder falar com a internet. O que ele precisa — os próprios dados, os
próprios assets — continua funcionando.

**O que NÃO é o objetivo, e precisa estar dito para ninguém prometer demais:** CSP aqui **não contém
o script do usuário**, e não há como fazer com que contenha. O script é avaliado por `new Function`
(`app/project/ModuleRegistry.ts:169`), então a política **tem** de levar `'unsafe-eval'`. O que ela
compra é **para onde a página pode falar e de onde pode carregar** — nada mais. Prometer contenção
de execução seria repetir o defeito que a auditoria achou no JSDoc da CSP do editor.

**Dentro:** `electron/game-main.cjs` e o teste ao lado. **Fora:** a HUD (plano próprio), o
`estilos.css` de projeto (plano próprio, e **depois** deste), o `window.open` do editor (plano
próprio), e o que a §9 do `CLAUDE.md` proíbe.

**A regra de alcance da §7 não se aplica**, e vale dizer por quê: este plano **não acrescenta
nenhum membro à API pública**. Nada aqui chega ao script do usuário.

**Aceite.** Um jogo exportado abre, roda, carrega sprite e som, grava o save — e uma tentativa de
`fetch` para fora falha com violação de CSP no console.

## 2. Código conferido

Conferido pelo chefe em 2026-10-21.

| Arquivo e linha | Constatado |
|---|---|
| `electron/game-main.cjs` | **zero ocorrências de `Content-Security-Policy`** |
| `electron/game-main.cjs:20-22` | `SCHEME = 'stealthy-game'`, `HOST`, `START_PAGE = stealthy-game://<host>/jogo` |
| `electron/game-main.cjs:24-27` | uma `registerSchemesAsPrivileged`, com o esquema do jogo |
| `electron/game-main.cjs:176` | `protocol.handle(SCHEME, …)` — é por aqui que tudo é servido |
| **`electron/game-main.cjs:15-17`** | **o comentário diz, de propósito: «A rede continua ao alcance, como numa página.»** Foi decisão escrita, não esquecimento |
| `electron/game-main.cjs:259-260` | permissões negadas pelos **dois** handlers, **incondicionalmente** (`answer(false)` e `() => false`) — mais apertado que o editor, que usa conjunto vazio |
| `electron/game-main.cjs:267-269` | os **três** eventos de navegação ligados ao `keepInsideGame` |
| `electron/game-main.cjs:270` | `setWindowOpenHandler` nega, **sem `shell.openExternal`** — logo o jogo **não tem** o buraco de vazamento por `window.open` que o editor tem |
| `app/jogo/page.tsx:43-44` | `fetch(\`${dataUrl}/${file}\`)` — então `connect-src 'none'` **quebraria o jogo** |
| `electron/editor-site.cjs:108-128` | a política do editor, em doze diretivas, já com o motivo escrito e com teste |
| `app/project/ModuleRegistry.ts:169` | `new Function(...)` — a razão de `'unsafe-eval'` ser requisito, e não escolha |

**A leitura que muda o tom do plano:** a casca do jogo é, em tudo o mais, **mais apertada que a do
editor**. A única coisa aberta é a rede, e ela está aberta por decisão. Então este plano não conserta
um descuido: **revisita uma decisão que envelheceu**, porque ela foi tomada antes de o formato do
projeto virar contrato público que **viaja entre usuários** (§1 do `CLAUDE.md`).

E a assimetria de hoje está invertida: **o lado que roda código de terceiro e é distribuído a
estranhos é o que está sem política; o lado protegido é o que o autor roda na própria máquina.**

## 3. Decisões

### Travadas

| # | Decisão | Por quê |
|---|---|---|
| D1 | **A política é a do editor, reduzida** | ela já existe, já tem o motivo escrito e já tem teste (`electron/editor-site.test.ts`). Escrever outra do zero é refazer o raciocínio e errar diferente |
| D2 | **Sai o que é do Monaco: `worker-src blob:` e `font-src data:`** | o jogo não tem Monaco. Diretiva larga que ninguém usa é superfície de graça |
| D3 | **`connect-src` leva `'self'` e o esquema do jogo, e mais nada** | é o que o `fetch` de `app/jogo/page.tsx:44` precisa. Internet não entra |
| D4 | **`'unsafe-eval'` e `'unsafe-inline'` em `script-src` ficam** | o primeiro porque o script do usuário é `new Function`; o segundo porque a página é build do Next, com script inline sem nonce. **Tirar qualquer um dos dois quebra o jogo**, e é o erro intuitivo |
| D5 | **O comentário das linhas 15-17 é reescrito, não apagado** | ele afirma hoje que a rede está ao alcance. Depois deste plano isso fica falso, e comentário falso é pior que comentário nenhum |
| D6 | **A política diz também o que NÃO fecha** | `connect-src` não cobre `window.open` — aqui o `setWindowOpenHandler` nega, então está fechado **por outro mecanismo**, e isso tem de estar escrito para ninguém relaxar o handler achando que a CSP cobre |

### Pendentes para o usuário

| # | Pergunta | Recomendação |
|---|---|---|
| 1 | **Jogo que QUEIRA rede** — placar online, por exemplo | **Não resolver agora.** Hoje ninguém pode, e ninguém reclamou. Quando alguém quiser, a resposta é um campo no `projeto.json` listando os hosts permitidos, que entra no `connect-src` — e aí é decisão de produto, porque é o usuário autorizando o jogo de outra pessoa a falar com a internet. Abrir isso junto faria este plano virar outro |

## 4. Designação de agentes

**É esta a seção que o workflow `equipe` recebe como `designacao`** (`CLAUDE.md` §7).

| Passo | Agente | Modelo | Esforço | Por quê |
|---|---|---|---|---|
| P-01, P-02 | **`electron-senior`**, cerca `electron/game-main.cjs` e o teste dele, especialidade 'casca do jogo e superfície de segurança' | **opus** | **high** | é segurança numa casca que roda código de terceiro, e o risco é apertar demais: `script-src` sem `'unsafe-eval'` mata todo jogo exportado, e `connect-src` sem o esquema mata o carregamento. Os dois quebram **em silêncio no artefato instalado**, onde o gate não olha |
| P-03 | `electron-casca-jogo` | sonnet | medium | o comentário das 15-17 e o JSDoc da política, com a D6 |
| gerente | `stealthy-electron-gerente` | sonnet | **high** | um arquivo só, então as ondas são sequenciais. O serviço é a revisão aprofundada de uma política de segurança |
| revisor base | `stealthy-electron-revisor` | sonnet | **high** | conferir diretiva por diretiva contra o que a página do jogo realmente usa, e conferir que o teste não é modelo escrito no próprio teste — foi esse o achado da auditoria contra a CSP do editor |

## 5. Passos

| # | O quê |
|---|---|
| **P-01** | a política do jogo, derivada da do editor pelas D1 a D4 |
| **P-02** | ela entra nas respostas de documento do `protocol.handle`, como o editor faz |
| **P-03** | o comentário das 15-17 deixa de dizer que a rede está ao alcance; o JSDoc diz o que a política fecha **e o que não** |

**Ondas:** P-01 → P-02 → P-03.

## 6. Riscos

| Risco | Mitigação |
|---|---|
| **Apertar demais e matar todo jogo exportado** | D4, com as duas folgas nomeadas e o motivo de cada uma. É o risco principal, porque falha no artefato instalado, onde o `npm run check` não chega |
| **`connect-src` sem o esquema** e o jogo não carregar os dados | D3, com a linha do `fetch` citada na §2 |
| **Teste que confere um modelo escrito no próprio teste** | achado da auditoria contra a CSP do editor; o revisor tem de exigir que o teste confira a política contra o que a página usa |
| **Deixar o comentário velho** afirmando que a rede está livre | D5 |
| **Alguém relaxar o `setWindowOpenHandler` depois** achando que a CSP cobre | D6, escrito no JSDoc |

## 7. O que prova

**Prova manual, de propósito**, porque o `npm run check` não empacota: exportar um jogo, abrir, ver
sprite e som carregando e o save gravando — e um `fetch('https://example.com')` posto à mão num
script do projeto falhando com violação de CSP no console.

Teste automático: a política existe, leva as duas folgas que a D4 nomeia, **não** leva o que a D2
tirou, e o `connect-src` tem o esquema do jogo.

## 8. Endurecimento

| Gravidade | Problema | Como fechou |
|---|---|---|
| alta | o plano poderia prometer que a CSP contém o script do usuário, e não contém | §1 diz o que ela **não** é, antes de dizer o que é |
| alta | `script-src` sem `'unsafe-eval'` é o erro intuitivo e mata todo jogo exportado | D4, e é o risco nº 1 da §6 |
| média | a rede aberta era **decisão escrita**, não descuido — tratá-la como bug seria impreciso | §2 cita a linha, e a §1 diz que o plano revisita uma decisão que envelheceu |
| média | fechar a rede e deixar o comentário velho | D5 |

## 9. Histórico

- 2026-10-21 — o chefe foi levantar o terreno da HUD do jogo exportado e achou, de passagem, que o
  `game-main.cjs` não tem CSP. O arquiteto de jogos, consultado sobre a HUD, pôs **a CSP em primeiro
  lugar na fila**, antes da HUD, com o argumento de que é o menor plano da lista e o que fecha mais
  risco por linha escrita — e apontou a assimetria invertida. O usuário aceitou a ordem.
