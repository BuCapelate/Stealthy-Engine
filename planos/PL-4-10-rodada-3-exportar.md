# PL-4-10 — Rodada 3: o botão Exportar

- **Estado:** **executado e commitado; a Fase 4 que ele serve NÃO está fechada.** Todos os passos
  (P-02 a P-06) estão no repositório: `4b99e99` (2026-10-01, P-02, P-03 e P-05), `37c47d2`
  (2026-10-05, o canal `project:export`), `d719d08` (2026-10-06, o botão Exportar) e `3cde27f`
  (2026-10-06, o ícone). O P-01 foi dissolvido pela §0. **O limite:** nada no repositório invoca o
  electron-builder, então a configuração de empacotamento existe e é testada, mas nenhum
  instalador foi gerado; e a prova humana da §8 não foi feita. Detalhe no Histórico, §9.
- **Pedido:** fechar a Fase 4. O que falta da Rodada 3, em `plan.md`: botão no editor e canal
  `project:export`; instalador e pasta do Windows e `.tar.gz` do Linux; filtro do `out/`;
  permissão de execução no `.tar.gz`; nome do desinstalador; ícone do jogo.
- **Criado em:** 2026-09-30 · **Aprovado em:** 2026-09-30 · **Executado em:** 2026-09-30 a
  2026-10-06, em quatro commits (o primeiro com P-02, P-03 e P-05; depois os três da rodada).
- **Mudança significativa (CLAUDE.md §7):** **Sim** — canal IPC novo, tela nova no editor,
  mudança no formato de projeto (ícone) e no empacotamento.
- **Escrito em etapas**, pela regra do usuário de 2026-09-29: forma primeiro, curta, e o detalhe
  só do que sobreviver. O mecanismo das três etapas existe no motor da empresa; aqui ele é
  aplicado à mão, porque este repositório ainda tem o planejamento de uma passada só.

---

## 0. A decisão estrutural que ordena tudo — **premissa falsa, e o que a substituiu**

> **Corrigido em 2026-09-30.** Tudo o que esta seção afirmava abaixo estava **errado na premissa**,
> e a decisão que o usuário tomou sobre ela foi tomada sobre informação falsa do chefe. O texto
> original fica, riscado pelo que vem aqui, porque apagá-lo esconderia como o erro passou.
>
> **O que eu afirmei:** que a pasta compartilhada é `%APPDATA%\Jogo Stealthy`, derivada do
> `productName` do empacotamento, e que dar `productName` por jogo a mudaria de lugar, orfanando
> o save de quem já joga.
>
> **Quem derrubou:** o `stealthy-electron-senior`, que **parou antes de editar** e devolveu a
> prova em vez de cumprir a ordem. Conferido elo por elo pelo chefe:
> - o `package.json` **não tem `productName` no topo** — só `name: "stealthy-engine"`;
> - o Electron resolve o nome como `packageJson.productName ?? packageJson.name`, do package.json
>   **do app empacotado**;
> - o electron-builder **apaga o bloco `build`** do package.json empacotado (`"build"` está em
>   `ignoredPackageMetadataProperties`, `app-builder-lib/out/fileTransformer.js:59`), e este
>   repositório não define `extraMetadata` — então `build.productName` **nunca chega ao app**;
> - o `main` ainda é `electron/main.cjs`, a casca do **editor**;
> - no disco: `%APPDATA%` tem `Electron` e as duas pastas `com.stealthy.jogo.*`. **Não existe
>   `Jogo Stealthy` nem `stealthy-engine`**, e o `%APPDATA%\Electron` **não tem `save.json`**.
>
> **A consequência é maior que o passo:** nenhum jogo deste repositório foi empacotado, e não há
> save numa pasta compartilhada para herdar. **A população que o mecanismo de herança protege é
> zero.**
>
> **Decisão do usuário, 2026-09-30: tirar o mecanismo de herança inteiro** — `readSharedSave`, a
> marca `save.migrado.json` e o `sharedUserFolder`. **Em execução pela equipe de Electron.**
>
> **E isto dissolve esta seção em vez de resolvê-la:** sem o `sharedUserFolder`, some a
> dependência do `productName`. O **P-01 deixa de existir**, e o **P-03 deixa de depender dele**.
>
> **A lição, que vale mais que o conserto:** o plano, a aprovação do usuário e o despacho passaram
> pelos três sem ninguém conferir a premissa. Quem pegou foi o especialista, no instante de
> editar, porque a tarefa dizia "se o que você achar divergir, pare e devolva". Foi a **segunda
> vez no mesmo dia** que uma recusa fundamentada evitou um defeito silencioso.

### ~~A versão original desta seção~~ (mantida como registro)

**Dar `productName` próprio a cada jogo apaga o save de quem já joga, em silêncio.** Esta é a
única coisa que precisa ser decidida antes de qualquer outra, e é por isso que ela abre o plano.

O caminho, conferido no código e registrado no `memory.md` como pendência ligada a esta rodada:

- `electron/game-main.cjs` lê `sharedUserFolder = app.getPath('userData')` **antes** do `setPath`.
- Essa pasta é `%APPDATA%\<app.getName()>`, e `app.getName()` vem do **`productName` com que o
  jogo foi empacotado**.
- Hoje todos os jogos são empacotados com o mesmo `productName`, então essa é a pasta que todos
  dividiam — e é de lá que o save antigo é herdado na primeira abertura.
- **No instante em que a Rodada 3 der `productName` próprio a cada jogo**, essa pasta muda de
  lugar. A leitura de reserva não acha save nenhum, nada é registrado, e **o progresso de quem já
  jogava fica órfão**. Sem erro, sem linha no console, sem sintoma — o jogador só vê o jogo
  começar do zero.

**É a mesma classe de defeito que o `PL-4-07` acabou de fechar**, e voltaria pela porta que esta
rodada abre.

**DECIDIDO pelo usuário em 2026-09-30: congelar a pasta antiga num literal.** Ela passa a ser um
literal nomeado, montado sobre `app.getPath('appData')` em vez de `getPath('userData')`, e
**amarrado ao `productName` de hoje por teste** — o mesmo padrão que `electron/game-app-id.test.ts`
já usa para o `build.appId`. A herança deixa de depender de como o jogo foi empacotado, que é o que
a torna frágil.

**A amarra é a parte que não pode ser esquecida.** Sem o teste, o literal vira um nome solto que
ninguém sabe de onde veio, e a próxima pessoa que trocar o `productName` do `package.json` não terá
como saber que quebrou a herança de save. O teste é o que liga os dois.

**O que isto ordena:** o literal e o teste dele entram **antes** de qualquer item que dê
`productName` próprio ao jogo. A ordem não é preferência; é o que impede a perda de save.

## 1. Objetivo

Exportar um jogo pelo editor, em dois cliques, e o que sai roda na máquina de quem joga sem a
engine instalada — em pasta ou por instalador.

## 2. O que fica de fora, e por quê

- **Exportação web.** Fora do escopo pelo `CLAUDE.md` §9, e nada aqui a reabre.
- **Assinatura do executável.** Decidido em 2026-09-13: sai sem assinar, e o Windows vai avisar.
- **macOS.** Windows e Linux `.tar.gz`, como o `spec.md` §7 fechou.
- **Os oito importantes da auditoria do `PL-4-07`.** São o `PL-4-08`, e misturá-los aqui faria
  esta rodada carregar dívida de outra.

## 3. O que cada item pendente tem de fechar

Uma linha por item. **O detalhe de cada um é a etapa 2, e só dos que sobreviverem a esta forma.**

| Item | O que ele tem de fechar |
|---|---|
| **Botão e canal `project:export`** | exportar sem sair do editor, com o caminho escolhido pelo usuário; o canal é **novo** e passa pela mesma cerca de disco dos outros |
| **Empacotamento Windows e Linux** | instalador e pasta no Windows, `.tar.gz` no Linux, **os dois saindo do Windows** — já provado à mão na Rodada 1, falta a configuração de verdade |
| **Filtro do `out/`** | o jogo deixa de levar `monaco`, `blockly`, `types`, `editor`, `exemplo` e `_not-found` — **24 dos 30 MB**, sem tocar na configuração do Next. O `_next` fica como está, e o porquê está na §3 |
| **Permissão de execução no `.tar.gz`** | quem baixa no Linux consegue rodar sem `chmod` |
| **Nome do desinstalador** | o que aparece em "Adicionar ou remover programas" é o jogo, não a engine |
| **Ícone do jogo** | campo novo no `projeto.json`, e ele vira o ícone do executável e da janela |

### As três perguntas da forma, e como cada uma fechou

**1. A pasta compartilhada.** Decidida pelo usuário: **congelar num literal**, com a amarra por
teste. Está na §0, e é ela que dá a ordem da rodada.

**2. O ícone fica nesta rodada, como último item, com um gatilho de saída.** O campo no
`projeto.json` é uma linha; o que pode crescer é o lado do empacotamento, porque o Windows quer
`.ico` e o que o autor tem é um `.png`. **O gatilho:** se fechar o item exigir converter imagem —
biblioteca nova, dependência nova —, ele **para e vira item próprio**, porque dependência nova é
mudança significativa e não entra por tabela. Enquanto for "apontar o arquivo que o autor já tem",
fica aqui.

**3. O filtro do `out/` não é uma coisa, são duas — e a conta decide.** Medido agora, no `out/`
deste repositório:

| | |
|---|---|
| `out/` inteiro, que o jogo leva hoje | **30 MB** |
| Só do editor: `monaco`, `blockly`, `types`, `editor`, `exemplo`, `_not-found` | **24 MB** |

**A parte grande é trivial.** `monaco`, `blockly` e `types` são pastas de `public/`, copiadas
verbatim pela exportação do Next — tirá-las é **não copiar três pastas**, sem tocar na
configuração do Next. São **24 dos 30 MB**, e o Monaco sozinho, que é o editor de código, são 24.

**A parte difícil é o `_next`**, 5,2 MB de pedaços de JavaScript compartilhados entre as telas:
separar o que é do jogo do que é do editor exige analisar pedaço por pedaço, e aí sim mexe na
configuração.

**Decisão:** esta rodada faz **só a parte trivial**, e o `_next` fica registrado com o número. Um
jogo de 6 MB em vez de 30 é o ganho; espremer os últimos 5 MB de um jogo de desktop não paga o
risco de quebrar o que já roda.

---

## 4. Designação de agentes

Escrita pelo chefe em 2026-09-30, porque este plano foi feito à mão e não passou pela triagem.
Uma linha por agente, por onda. **É esta a seção que o workflow `equipe` recebe como
`designacao`**, pelo contrato do `CLAUDE.md` §7 — e é por isso que ela é a §4, e não outra.
Omiti-la faz cada agente cair no padrão por papel, em silêncio.

**Onda A — Electron (P-02, P-03, P-05).** Executada em 2026-09-30.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `electron-gerente` | sonnet | medium | distribuir três passos de uma área só é ordenação, não invenção |
| `electron-senior` | opus | high | **P-02**, que decide a forma da pasta exportada; é o passo de que os outros dependem, e errar o filtro só aparece na máquina de quem joga |
| `electron-empacotamento` | sonnet | high | **P-03** e **P-05**: configuração declarativa, mas `package.json` está fora da liberação e o bit de execução em `.tar.gz` é detalhe fácil de errar em silêncio |
| `electron-revisor` | sonnet | medium | revisão leve de três passos com prova rodada |

**Onda de correção — Electron.** Executada em 2026-09-30, sobre dois importantes da auditoria.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `electron-senior` | opus | high | os dois defeitos no arquivo que ele escreveu, e o segundo é perda silenciosa de dado do usuário: exige escolher entre saídas com troco, não aplicar receita |
| `electron-gerente` | sonnet | medium | uma onda, um especialista, dois achados já diagnosticados: é conferência, não distribuição |
| `electron-revisor` | sonnet | high | revisão de correção pós-auditoria, onde o risco é o conserto parecer feito sem estar |

**Onda B — P-04, canal e botão.** Designada em 2026-10-01. **Vai em três sub-ondas**, porque P-04 e
P-06 cruzam duas áreas e o formato do projeto tem de existir antes de o empacotador poder lê-lo.

**B1 — Electron, o canal `project:export`.**

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `electron-gerente` | sonnet | medium | um passo, um especialista; é ordenação |
| `electron-casca-editor` | **opus** | **high** | canal IPC **novo** na casca do editor, passando pela cerca de disco, e com uma decisão de forma em aberto: se o canal só monta a pasta ou também roda o empacotador. Errar aqui abre a casca ou deixa pasta pela metade no disco do usuário |
| `electron-revisor` | sonnet | high | canal novo é superfície de segurança; a revisão leve aqui vale mais que em passo de lógica |

**B1c — Electron, correção da B1.** Três importantes da auditoria, os três no que a B1 escreveu.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `electron-gerente` | sonnet | medium | três consertos já diagnosticados, um especialista: é conferência |
| `electron-casca-editor` | **opus** | **high** | dois dos três são **texto que o usuário da engine vai ler**, e o terceiro é concorrência no processo principal. E um deles precisa decidir sobre cerca alheia sem invadi-la |
| `electron-revisor` | sonnet | high | correção pós-auditoria, onde o risco é o conserto parecer feito sem estar |

**B1d — Electron, última correção da B1.** Quatro achados da auditoria da B1c, três de texto e um
de risco futuro. **É a última volta neste pedaço, por decisão do usuário em 2026-10-05:** três
rodadas de correção, três auditorias, nenhum bloqueio, e os achados estreitando até redação de
comentário. A cadeia existe para pegar defeito que chega em quem usa; uma quarta volta custa mais
do que devolve. **Não haverá auditoria depois desta onda** — a revisão do revisor base é a última
conferência antes do commit.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `electron-gerente` | sonnet | medium | quatro consertos já diagnosticados, um especialista |
| `electron-casca-editor` | sonnet | high | três são texto e um é tirar um spread; o diagnóstico está completo, então não paga Opus — mas é a última conferência antes do commit, e por isso esforço alto |
| `electron-revisor` | sonnet | high | **sem auditoria depois**: esta revisão é a última linha de defesa |

**B2 — Front, o botão Exportar.** Designada em 2026-10-05. **O campo do ícone saiu desta onda** e
vira onda própria: é mudança no formato do projeto, e misturá-la com o botão faria uma onda carregar
duas naturezas de risco.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `front-gerente` | sonnet | medium | dois arquivos, duas cercas, uma dependência de ordem |
| `front-projeto` | sonnet | medium | uma declaração de tipo em `bridge.d.ts`, mais a conferência do duplo falso da ponte no teste |
| `front-paineis` | sonnet | **high** | o botão, e **a mensagem que o usuário lê** — que não pode afirmar que nada ficou no destino. Texto que mente é o defeito que três auditorias desta rodada perseguiram |
| `front-revisor` | sonnet | high | o risco desta onda é a mensagem, não o botão |

**B2c — Front, correção da B2.** A B2 voltou em **impasse**: a revisão reprovou depois de duas
voltas, e com razão. **Duas das quatro causas foram instruções do chefe** — ele afirmou como
verdadeira uma frase que o código recusa, e pediu "mostre o estado antes de chamar", o que virou
dependência de quadro num app que não entrega quadro sem foco (`CLAUDE.md` §10). O gate estava
verde: o problema era texto que mente e um travamento, que teste nenhum pega.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `front-gerente` | sonnet | medium | quatro consertos diagnosticados, um especialista |
| `front-paineis` | sonnet | **high** | o risco é de novo **o texto que o usuário lê**, e a moldura anterior estava errada |
| `front-revisor` | sonnet | high | foi ele que pegou os quatro; esta revisão fecha o que ele abriu |

**B2d — Front, última correção do botão.** Quatro importantes da auditoria da B2c. **Última volta
neste pedaço, por decisão do usuário em 2026-10-06, pelo mesmo critério da B1d:** parar quando os
achados deixam de ser defeito que chega em quem usa. **Não haverá auditoria depois desta onda.**

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `front-gerente` | sonnet | medium | quatro consertos diagnosticados, um especialista |
| `front-paineis` | sonnet | **high** | um esconde escrita no arquivo do usuário, um deixa estado visivelmente errado, e um degrada **todas** as mensagens de erro do canal em silêncio |
| `front-revisor` | sonnet | high | **sem auditoria depois**: é a última conferência antes do commit |

**C1 — Front, o campo do ícone no formato do projeto.** Despachada em 2026-10-06. **Mudança no
formato do projeto**, logo significativa pela §7. E o contexto mudou desde que este plano foi
escrito: pela §1 do `CLAUDE.md` o formato passou a ser **contrato público**, porque a engine vai
abrir projeto de outra pessoa — então o caminho do ícone é **entrada não confiável**, e o
`validate.ts` é borda de segurança, não só de formato.

| Agente | Modelo | Esforço | Por quê |
|---|---|---|---|
| `front-gerente` | sonnet | medium | um passo, um especialista |
| `front-projeto` | sonnet | **high** | formato de projeto **e** borda de segurança: caminho vindo de arquivo de estranho que aponte para fora do projeto é leitura fora da cerca |
| `front-revisor` | sonnet | high | o risco é o caminho, não o campo |

**C1b — Front, a mensagem do ícone.** Achado do revisor na C1, e é a §1 aplicada: `"icon":
"assets/heroi.png"` é o palpite natural do autor, e hoje **o projeto para de abrir** com uma frase
que descreve o sintoma e nunca a correção. Corre **em paralelo com a C2**, porque não dividem
arquivo. `front-projeto`: sonnet, high — é texto que decide se o projeto abre. `front-revisor`:
sonnet, medium.

**C2 — Electron, o ícone no empacotamento e na janela.** Depois da C1, porque lê o campo que ela
cria. **Tem o gatilho de saída da §3:** se fechar exigir converter imagem — dependência nova —,
para e vira item próprio.

**C1c — Front, a sugestão em campo com regra cruzada.** Um importante da auditoria do ícone.
**Sem auditoria depois:** é mudança de duas chamadas e um JSDoc, dentro de área já auditada.
`front-projeto`: sonnet, medium — já diagnosticado. `front-revisor`: sonnet, medium.
`front-gerente`: sonnet, low.

**Dos três importantes da auditoria do ícone, um foi derrubado pelo chefe.** O achado de que o
electron-builder cairia num `icon.*` da raiz **não se sustenta**: `buildSourceCandidates` expande
variantes *de cada fonte dada* e não inventa nenhuma, e o chamador do Windows passa
`asArray(win.icon || config.icon)` com `[]` de reserva — sem ícone configurado não há candidato, e
sai o aviso `application icon is not set`. No Linux a reserva é o ícone padrão do Electron. Os `roots`
de `resolveIcon` incluem a pasta do projeto (e o `buildResources`, se existir), mas só servem para
**resolver as fontes dadas**: com zero fontes não há o que resolver, e raiz nenhuma é varrida.
O comentário de `tools/game-packaging.mjs` está correto, e não "verdadeiro por acidente".

**B3 — Electron, o lado do empacotamento do ícone.** Depois de B2, porque lê o campo que ela cria.

**Onda C — P-06, ícone.** O gatilho de saída da §3 decide se ela existe.

---

# Etapa 2 — o detalhe

Escrita em 2026-09-30, depois de a forma ser aprovada. **Só dos itens que a forma manteve.**

## 5. Código conferido

- **`package.json` → `build` tem duas linhas:** `appId` e `productName`. Tudo o mais que o
  electron-builder precisa — alvos, ícone, nome do desinstalador, arquivos incluídos — **não
  existe ainda**. A Rodada 1 provou o empacotador à mão, fora do repositório; a configuração de
  verdade é desta rodada.
- **Não existe cópia do site para filtrar.** `tools/play-local.mjs:84` aponta
  `STEALTHY_GAME_SITE` **direto para o `out/`**, e a casca (`electron/game-main.cjs:54`) só lê
  essa variável. **Quem vai copiar é o Exportar**, que ainda não existe — então "filtrar o `out/`"
  não é um passo separado: é **como o Exportar monta a pasta**, e por isso deixou de ser item
  próprio e virou parte do P-02. *(Correção da forma, feita na etapa 2 por leitura do código.)*
- **`app/project/layout.json`** já nomeia `gameDataFolder`, `gameManifest` e `exportMarker` — a
  exportação tem onde declarar os nomes novos sem espalhá-los pelo código.
- **A cerca de disco do editor** é `electron/project-access.cjs`; o canal novo passa por ela.

## 6. Passos

| # | O quê | Quem | Depende de |
|---|---|---|---|
| ~~**P-01**~~ | ~~A pasta compartilhada vira literal~~ — **dissolvido pela §0**: a herança foi removida inteira, some a dependência do `productName`, e não há literal a congelar | — | — |
| **P-02** | O módulo que monta a pasta do jogo: copia o `out/` **sem** `monaco`, `blockly`, `types`, `editor`, `exemplo` e `_not-found`, mais os dados do jogo | Electron, `empacotamento` | — |
| **P-03** | Configuração do electron-builder: alvos Windows (instalador e pasta) e Linux `.tar.gz`, nome do desinstalador, `productName` por jogo | Electron, `empacotamento` | — |
| **P-04** | Canal `project:export` e o botão no editor | Electron `casca-editor` + Front `paineis` | P-02, P-03 |
| **P-05** | Permissão de execução no `.tar.gz` do Linux | Electron, `empacotamento` | P-03 |
| **P-06** | Ícone: campo no `projeto.json` e no empacotamento | Front `projeto` + Electron `empacotamento` | P-03 |

**P-06 tem gatilho de saída**, da §3: se fechar exigir converter imagem — dependência nova —, ele
para e vira item próprio.

## 7. Riscos

| Risco | Mitigação |
|---|---|
| **`productName` por jogo mudar a pasta de save** | deixou de ser risco: a herança saiu inteira e a pasta sai do `appId`, que vem do `id` do `projeto.json`, não do `productName` |
| **O `_next` levar pedaços do editor** para dentro do jogo | aceito e medido: 5,2 MB, registrado na §3. Espremer exige analisar pedaço por pedaço e mexer na configuração do Next |
| **Exportar num caminho que o usuário não pode escrever** | o P-04 devolve o erro em pt-BR pela mesma borda dos outros canais, e não deixa pasta pela metade |
| **`productName` com caractere que o Windows recusa** | já resolvido: `displayNameFrom` em `tools/game-identity.mjs` limpa e cai na reserva |

## 8. O que prova a fase

O entregável do `plan.md` não muda: **exportar o jogo mínimo em pasta, copiar para um pendrive,
rodar em outro PC sem a engine e confirmar que o save acompanhou.** Nenhum teste automático
alcança isso — é prova humana, e é assim que ela será registrada.

## 9. Histórico

- 2026-09-30 — forma escrita pelo chefe, em etapa única, aplicando à mão a regra de planejamento
  em etapas. O detalhe não foi escrito, e não será até esta forma ser aprovada.
- 2026-09-30 — **forma aprovada.** O usuário decidiu a §0 (congelar a pasta antiga num literal). As
  outras duas perguntas o chefe fechou sem devolver ao usuário: o ícone fica, com gatilho de saída
  se exigir dependência nova; e o filtro do `out/` foi **medido** em vez de estimado — 24 dos 30 MB
  saem sem tocar na configuração do Next, e os 5,2 MB do `_next` ficam registrados com o número.
  **A etapa 1 custou duas leituras de disco e nenhuma chamada de agente.**
- 2026-10-01 — **`4b99e99`: P-02, P-03 e P-05.** A exportação monta a pasta do jogo (o `out/` sem
  o editor, mais os dados), a configuração do electron-builder diz o que incluir, o `.tar.gz` do
  Linux sai com permissão de execução, e o desinstalador leva o nome do jogo.
- 2026-10-05 — **`37c47d2`: P-04, o canal.** `project:export` na casca do editor, passando pela
  cerca de disco, em `electron/project-export.cjs`. Ele **monta a pasta** (`site` e `dados`); não
  roda o empacotador. Passou por três voltas de correção (B1, B1c, B1d), a última por decisão do
  usuário para parar quando os achados deixaram de ser defeito que chega a quem usa.
- 2026-10-06 — **`d719d08`: P-04, o botão.** O botão Exportar no editor, e mensagens que não
  afirmam o que o disco não garante (B2, B2c, B2d, nas mesmas condições da B1d).
- 2026-10-06 — **`3cde27f`: P-06, o ícone.** Campo `icon` no `projeto.json`, como nome de arquivo
  dentro de `assets/` e não caminho, validado na borda; vira o ícone da janela e a fonte do ícone
  do executável. Sem conversão de imagem, então o gatilho de saída da §3 não disparou. Dos três
  importantes da auditoria, um foi derrubado pelo chefe (§4, depois da C1c).
- 2026-10-07 — **O que a rodada NÃO entrega, escrito para ninguém ler "pronta" como "fase
  fechada".** (1) **Nada no repositório invoca o electron-builder**: ele é `devDependency`, nenhum
  script do `package.json` nem arquivo de `tools/` o executa, e a configuração existe e é testada
  sem que nenhum instalador tenha sido gerado. A pasta exportada tem `site` e `dados`, não tem
  executável nem instalador. (2) **A prova humana da §8 não foi feita.** O `plan.md` mantém a
  Fase 4 aberta por esses dois motivos.
