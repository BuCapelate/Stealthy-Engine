# Stealthy Engine — Briefing e estado vivo

> Lido em toda sessão via [CLAUDE.md](CLAUDE.md). Guarda o que não é derivável do código:
> decisões com data, progresso, pendências. Manter curto; o que virou código sai daqui.

## Estado atual (2026-09-22)

> Para continuar no mesmo esquema de trabalho, ler também
> [.claude/como-trabalhamos.md](.claude/como-trabalhamos.md), com o passo a passo da empresa, as
> regras de git e o próximo passo. O arquivo é local: está no `.gitignore` e não vai para o
> GitHub, então um clone novo não o tem.

- **Commits:** Fase 3 (`2cd7af6`), a troca de nome (`40982b1`) e a rodada 1 da Fase 4 (`e7bf424`,
  enviado em 2026-09-14) estão no GitHub. A rodada 2 (save) está **no working tree, sem commit**.

- **Fases 0 e 1 concluídas.** O harness existe e o núcleo da engine roda: o Pega-moedas foi
  verificado no navegador em `/exemplo`.
- **Fase 2 em andamento**, em três rodadas. As cinco pendências que a travavam foram fechadas em
  2026-09-09 e estão em [spec.md §3.4, §3.5, §4, §5 e §5.1](spec.md).
- **Rodada 1 da Fase 2 concluída** em 2026-09-10: câmera, formato de projeto em disco, IPC com a
  raiz imposta no processo de sistema, e o projeto de exemplo abrindo no editor.
- **Rodada 2 da Fase 2 concluída** em 2026-09-10: cena, inspetor, assets e console, com a cena
  voltando para o disco sem perder o que o leitor não modela.
- **Rodada 3a concluída** em 2026-09-10: o TypeScript do usuário compila e roda dentro do editor,
  com play, pausa e stop.
- **Rodada 3b concluída** em 2026-09-10: Monaco no editor, com autocomplete e erro de tipo sobre a
  API da engine. **Fase 2 fechada.**
- **Fase 3 concluída** em 2026-09-12: o gerador de blocos, provado por teste, e a aba Blocos no
  editor, com a moeda do exemplo montada em blocos. Verificada no navegador.
- **Nome trocado** em 2026-09-13: Stelty virou Stealthy, inclusive no `import` e nas peças.
- **Agora:** Fase 4, a exportação, em três rodadas. A pendência 8 fechou em 2026-09-13, e não
  resta nenhuma aberta. **Rodada 1 concluída** em 2026-09-13: o jogo roda sozinho, numa casca
  Electron própria, sem servidor e sem compilador. **Rodada 2 implementada** no mesmo dia: o save
  sobrevive a fechar e reabrir o jogo. **Ainda sem commit** (2026-09-22): a rodada 2 e todas as
  correções dela estão no working tree; o commit `e7bf424` da rodada 1 já está no GitHub. Falta o
  botão Exportar.
- **Planos do save.** O `PL-4-01`, primeiro plano da empresa, com os achados da segunda revisão
  da rodada 2, foi executado em 2026-09-14, e a auditoria dele saiu **APROVADO COM ATENÇÕES**. Os
  achados dela viraram o `PL-4-02`, que está **aberto**: executado pelas equipes Electron, Engine,
  Blocos e Documentação, faltam o gate do chefe, a auditoria e o fechamento. Os achados que o
  usuário deixou para depois estão nas pendências de save, em "Pendências conhecidas do editor".
  A rodada 2 foi feita antes da regra de um plano por alteração (decisão 80) e não tem plano
  próprio; não se escreve plano retroativo, e o `PL-4-01` e o `PL-4-02` cobrem as correções.

## Como rodar

```bash
npm install
npm run dev        # editor no navegador
npm run desktop    # editor na janela Electron
npm run check      # gate: typecheck, lint e test
```

Protótipo de origem: `../SteltyProject`. O jogo stealth em `app/game/` é a semente da engine, e
`tutorialGeral/` é a semente da documentação.

## Decisões consolidadas

Entrevista de harness com o Claude Code, **2026-09-09**:

| # | Decisão |
|---|---|
| 1 | Produto é um app Electron único, editor e runtime juntos |
| 2 | `SteltyProject/app/game/` é extraído e generalizado como semente da engine |
| 3 | Público: quem já programa um pouco. TS + HTML principal, blocos como alternativa |
| 4 | Jogo entregue como desktop. Web fora do MVP |
| 5 | Repositório é um app Next único com pastas por camada. Sem monorepo |
| 6 | Render em Canvas 2D puro |
| 7 | Blocos com Blockly |
| 8 | Ferramental dia 0: git, Vitest, ESLint, Husky pre-commit. Sem Prettier |
| 9 | Autorização estrita: plano, aprovação explícita, execução. Toda escrita confirmada |
| 10 | Comentários: nenhum por padrão |
| 11 | Só Claude Code, sem CODEX.md |
| 12 | Skill única `/stelty-check`. Hook de typecheck em `.ts` e `.tsx`. Agent revisor automático em `engine/` e sob demanda no resto |
| 13 | Docs de apoio: `memory.md`, `spec.md`, `plan.md`, `docs/` em pt-BR |
| 14 | A escrita do harness inclui scaffold mínimo, sem código de engine |
| 15 | `git init` e primeiro commit junto com a escrita |
| 16 | Permissões espelham o LegisFacil |
| 17 | Roadmap em 4 fases. Lista de fora de escopo confirmada |
| 18 | Versões: TypeScript 6, Next 16, React 19, Electron 44, Vitest 5, Husky 9, ESLint 9 |
| 19 | Nomes: pacote `stelty-engine`, app "Stelty Engine", skills `/stelty-*`, agent `stelty-engine-reviewer` |
| 20 | Papel do HTML: Canvas 2D desenha o mundo, HUD e menus são HTML sobre ele. A forma do vínculo é pendência 1 |
| 21 | JSDoc de uma linha em pt-BR nos símbolos de `engine/index.ts`, exceção à decisão 10 |
| 22 | Formatação: aspas simples, sem ponto-e-vírgula, 2 espaços, seguindo o protótipo |
| 23 | Agent revisor herda o modelo da sessão, sem `model` fixo no frontmatter |
| 24 | Exportação: electron-builder, instalador por usuário sem administrador, jogo autossuficiente com runtime junto, save ao lado do executável (revista na 77) |

Fechamento das pendências 1 a 8, também em **2026-09-09**, com o código do protótipo lido antes
de decidir. O desenho resultante está em [spec.md §3.2 e §3.3](spec.md):

| # | Decisão |
|---|---|
| 25 | HTML se liga ao jogo de duas formas: hook seletor `useGame` para HUD, e `Anchored` para elemento que segue uma entidade |
| 26 | Entidade se declara por classe que estende `Entity` **ou** por `defineEntity`. As duas produzem uma classe, para `instanceof` funcionar nas duas e existir um só modelo mental |
| 27 | Cena guarda só entidades. `TileMap` é um objeto adicionado à cena, então jogo sem tiles não carrega o conceito |
| 28 | Ganchos da entidade: `update`, `onCollide`, `onDestroy`. Criação no construtor; `destroy()` marca e a cena remove entre passos |
| 29 | Sprites entram na Fase 1. Câmera fica para a Fase 2 |
| 30 | Sem sistema de eventos. Referência direta, busca na cena e `onCollide` bastam; revisitar só se doer |
| 31 | Áudio mínimo entra na Fase 1: efeito, música em laço, volume, parar |
| 32 | Colisão entende retângulo e círculo. Lançar raio contra o mapa fica para quando houver IA pedindo |

Decisões que a implementação da Fase 1 fechou, **2026-09-09**:

| # | Decisão |
|---|---|
| 33 | A classe de som chama `Sound`, não `Audio`, para não sombrear o `Audio` do navegador |
| 34 | Em `defineEntity`, campo com método `clone()` é copiado por entidade. `Animation` ganhou `clone()`; `Sprite` segue compartilhado, para a imagem carregar uma vez só |
| 35 | A ponte React mora em `app/state/` e usa `useSyncExternalStore`, sem Zustand |
| 36 | O jogo mínimo é `examples/pega-moedas/`, versionado, importando só de `@/engine` |
| 37 | Assets do exemplo são placeholders gerados por script, em `public/exemplo/` |

Decisões que abrem a Fase 2, **2026-09-09**:

| # | Decisão |
|---|---|
| 38 | A câmera segue uma entidade e trava nas bordas do mapa. Sem suavização e sem zoom |
| 39 | O editor de código é o Monaco, escolhido pelo autocomplete e pelo erro de tipo sobre a API da engine |
| 40 | O TS do usuário é compilado pelo compilador oficial do TypeScript, o único candidato que também verifica tipos |
| 41 | Um jogo é uma pasta em texto legível: `projeto.json`, `cenas/`, `scripts/`, `assets/` |
| 42 | O usuário escreve `import { … } from 'stelty'`, como em qualquer projeto TypeScript |
| 43 | O processo de sistema só aceita caminhos abaixo da pasta do projeto aberto, imposto no `main.cjs` |
| 44 | Zustand fica e passa a ser usado no estado compartilhado do editor |
| 45 | A Fase 2 sai em três rodadas: câmera e disco, telas do editor, Monaco e execução |

| 46 | A regra de nome de arquivo mora em `electron/safe-name.cjs`, e o leitor de projeto e a cerca do disco usam a mesma. Duas cópias divergiam, e um nome recusado numa passava na outra |
| 47 | Erro de disco é traduzido para pt-BR na borda, em `project-access.cjs`, porque o texto chega ao usuário |
| 48 | `Entity.visible` separa aparecer de colidir. Entidade invisível continua recebendo `update` e continua batendo, que é como se faz zona de gatilho |
| 49 | Gravar cena parte do JSON como veio do disco e escreve só os campos que o inspetor mexe. Serializar a partir dos nossos tipos apagaria o que o usuário escreveu à mão |
| 50 | O `stelty` é resolvido por registro de módulos próprio, e não pelo mapa de importação do navegador: roda igual no editor, no app e no jogo exportado, e o erro aponta o `.ts` do usuário |
| 51 | O compilador roda no editor, junto do Monaco, e entra por import dinâmico ao mandar jogar |
| 52 | Um script exporta `default` uma classe de entidade; o script manda no comportamento, o arquivo da cena manda na posição e no que aquela cópia tem de diferente |
| 53 | Um jogo só importa `stelty` e os arquivos do próprio projeto. Pacote de fora é recusado com a frase que diz o que vale |
| 54 | O Monaco entra por cópia local em `public/monaco`, posta pelo `npm install`, e não por CDN nem pelo empacotador: o app tem que abrir sem internet |
| 55 | As declarações da engine são geradas e **entram no git**, e o gate refaz e compara. Arquivo gerado que ninguém confere vira autocomplete mentindo |
| 56 | Jogar roda o que está na tela, salvo ou não. Cena e script saem da memória do editor |
| 57 | Blocos geram TS em mão única. Editar o TS à mão desconecta aquele arquivo dos blocos, com aviso, e o arquivo de blocos **não** é apagado |
| 58 | O conjunto inicial de blocos é o mínimo do pega-moedas: update, tecla, mover, encostar, destruir, variável e som |
| 59 | A cena carrega o som, e a entidade chega nele por `this.scene.sound`. Sem isso o bloco "tocar som" não tinha código limpo para gerar |
| 60 | O modelo de blocos é dado puro em `blocks/`, separado do Blockly, pela mesma razão que a engine é separada do React |
| 61 | O projeto mora em `BuMoreira/Stelty-Engine`, privado. O `Stelty-Project`, público, ficou com a história até `686c723` e não recebe mais nada |
| 62 | Arquivos do usuário que se importam um ao outro são aceitos, como no TypeScript. Herança dentro do círculo vira erro explicado, dizendo qual é o círculo |
| 63 | O `.blocos.json` guarda a montagem inteira do Blockly, com posição e peça solta, e não só o modelo. Reabrir tem que devolver a área de trabalho como a pessoa deixou |
| 64 | Quem manda no `.ts` é decidido ao abrir a aba, comparando o que as peças gerariam com o arquivo. Montagem incompleta não permite decidir, e na dúvida os blocos não escrevem |
| 65 | O projeto de exemplo é misturado, herói em TypeScript e moeda em blocos, em vez de um segundo exemplo só em blocos |
| 66 | O nome é **Stealthy**, de furtividade; "Stelty" foi erro de digitação. Vale para tudo: app "Stealthy Engine", pacote `stealthy-engine`, `import ... from 'stealthy'`, peças `stealthy_*`, `window.stealthy`, `stealthy-asset://`, skills `/stealthy-*` e agent `stealthy-engine-reviewer`. Substitui a 19. Sem apelido para o nome velho: não havia projeto de usuário para proteger. A pasta do protótipo, a pasta local e o repositório no GitHub ainda têm o nome antigo, e renomeá-los é do usuário |
| 67 | O Next vai em export estático, e o jogo exportado carrega as páginas por um protocolo próprio do Electron. Sem assinatura do executável por enquanto |
| 68 | Os scripts são compilados na exportação e viajam no `jogo.json`. O jogo roda pelo mesmo registro de módulos, sem o compilador, e as opções de compilação são um JSON só, dividido entre editor e exportação |
| 69 | O jogo exportado tem casca própria, `electron/game-main.cjs`, sem canal de disco: para quem joga, o jogo é código de terceiros |
| 70 | O botão Exportar funciona no editor rodando do repositório. Empacotar o próprio editor, com o electron-builder dentro, fica para depois da Fase 4 |
| 71 | Exportação para Windows, com instalador por usuário e pasta, e Linux em `.tar.gz`, tudo saindo do Windows |
| 72 | Save de chave e valor pela cena, `this.scene.save`. Dentro do editor dura só a partida |

Decisões da rodada 2 da Fase 4, o save, **2026-09-13/14**:

| # | Decisão |
|---|---|
| 73 | O save guarda número, texto e verdadeiro/falso, e `get` devolve o padrão também quando o tipo guardado é outro: `get('recorde', 0)` nunca devolve texto |
| 74 | A engine não grava disco: recebe um `SaveStorage` pelas opções do jogo. Guardar só marca a mudança, e o jogo grava no máximo uma vez por quadro |
| 75 | A casca do jogo ganha um preload próprio com só ler e gravar o save. O processo principal escolhe onde ele mora, confere o remetente, aceita só JSON de objeto de até 1 MB e junta gravações de meio segundo |
| 76 | Save estragado não derruba o jogo: vira `save.corrompido.json` e o jogo começa do zero. Com a pasta do executável travada, vale o save de lá até o primeiro save na pasta do usuário |
| 77 | Jogo instalado grava o save na pasta do usuário, e jogo em pasta grava ao lado do executável. O desinstalador do instalador, que também roda ao atualizar, apaga a pasta de instalação. A casca reconhece o instalado pelo `Uninstall *.exe` ao lado do executável |
| 78 | A casca do jogo não tem menu: o Ctrl+R do menu padrão recarregava o jogo no meio da partida. Ler o save grava antes o que estiver pendente, e devolve o pendente quando essa gravação falha |

Sem o menu, o F12 das ferramentas de desenvolvedor voltou só para o jogo rodando fora do pacote,
no `PL-4-01`; no jogo empacotado ele não abre nada.

Organização do trabalho, **2026-09-14**:

| # | Decisão |
|---|---|
| 79 | O trabalho é organizado como empresa (2026-09-14): usuário autoriza, chefe (sessão principal) distribui, equipes de Planejamento, Engine, Front, Blocos, Electron e Documentação têm gerente, revisor base e 5 especialistas cada, e a Auditoria é um departamento independente com chefe, revisor base e 5 auditores. A cadeia é sempre inteira, com 2 voltas antes de o impasse ir ao usuário. Detalhe no CLAUDE.md §7 |
| 80 | Todo pedido vira um plano em `planos/`, no formato de `planos/MODELO.md`, escrito e endurecido pela equipe de Planejamento antes de ir ao usuário. O formato parte da estruturação de planos do LegisFacil (passos com dependência, tamanho, pronto quando e prova; código conferido; decisões travadas, condicionadas e pendentes; endurecimento por gravidade), adaptado à Stealthy |
| 81 | Um agente não chama outro no Claude Code, então gerente distribui e equipe executa por workflow (`.claude/workflows/`), um por área, dentro do limite de 15 agentes. A auditoria recebe só o caminho do diff: nenhuma instrução do usuário ou do chefe entra nela |

Decisão do usuário no `PL-4-02`, sobre o save que não deu para ler, **2026-09-14**:

| # | Decisão |
|---|---|
| 82 | Save que não deu para ler é diferente de save estragado. Quando o tamanho ou a leitura do `save.json` falham, por exemplo porque outro programa segura o arquivo, a casca loga em pt-BR o caminho e o código do erro, o jogo começa do zero e o arquivo fica onde está, sem ser renomeado. Se a falha foi no `save.json` da pasta de gravação, o writer fica marcado como "não lido"; a falha no save ao lado do executável, quando se grava na pasta do usuário, só loga, porque ninguém grava por cima dele. Na primeira gravação com a marca, o original é copiado, sem cobrir nada, para o próximo nome livre de `save.corrompido*.json`, e só depois o save novo é gravado. Se o arquivo sumiu antes da cópia, a marca sai e a gravação segue; se a cópia falha por outro motivo, nada é gravado, o pedido e a marca ficam, sai um log e a gravação conta como falha. A marca sai antes de gravar, então fica no máximo uma cópia mesmo que a gravação falhe várias vezes, e nenhuma leitura tira a marca, nem uma que dê certo depois. A cópia pode ser de um save que estava bom e só estava preso: o nome diz "corrompido", mas o progresso pode estar inteiro nela. Junto, a leitura passou a tirar o BOM do começo do arquivo, que o Bloco de Notas grava e o JSON não aceita; antes, esse save ia para `save.corrompido.json` |

## Notas técnicas a não esquecer

- **ESLint 9, não 10.** O `npm install` marca a 9 como deprecated, mas a 10 quebra o
  `eslint-plugin-react` embutido no `eslint-config-next` 16.3, com erro em `getFilename`.
  Testado em 2026-09-09. Subir quando o `eslint-config-next` acompanhar.
- **Husky precisa do `.git` existindo.** O script `prepare` só instala o gancho se o repositório
  já foi inicializado. Rodar `npm install` antes do `git init` deixa o pre-commit silenciosamente
  desligado, e o commit passa sem gate. Aconteceu na Fase 0, em 2026-09-09, e foi corrigido com
  `npm run prepare`. Num clone novo a ordem já é a certa, porque o `.git` vem junto. Para
  conferir: `git config core.hooksPath` deve responder `.husky/_`.
- **`next-env.d.ts` é gerado.** Está no `.gitignore` e só aparece depois do primeiro `npm run
  dev` ou `npm run build`. Antes disso, `tsc` acusa erro no import de CSS em `app/layout.tsx`. O
  hook de typecheck detecta a ausência e avisa em vez de acusar erro falso.
- **Save do jogo exportado (Fase 4).** Só o jogo em pasta salva ao lado do executável; o jogo
  instalado grava na pasta do usuário, porque o desinstalador apaga a pasta de instalação
  (decisão 77). Salvar ao lado do executável falha quando a pasta é somente leitura, como num
  pendrive protegido. O caminho de reserva para a pasta do usuário é obrigatório.
- **Tamanho do jogo exportado.** Entre 150 MB e 250 MB, porque cada jogo carrega o runtime do
  Electron. Aceito na decisão 24; inviabiliza mandar jogo por e-mail.

- **O painel de preview não roda `requestAnimationFrame` sem foco.** Com a aba em segundo plano,
  `visibilityState` diz "visible" mas o navegador entrega zero quadros, e o jogo parece travado.
  Para testar de verdade: trazer a aba para a frente, clicar no canvas e então mandar as teclas.
  Não é bug da engine; um passo manual de cena move o jogador normalmente.
- **O compilador do React barra escrever em campo de objeto vindo de hook.** `game.renderer.showDebug = x`
  não passa no lint, nem dentro de `useEffect`. Chamar método passa, como `game.pause()`. Se um
  ajuste da interface precisar mexer no renderizador, exponha um método na engine.
- **Soma de float não fecha na conta.** Seis passos de um sessenta avos somam
  `0.09999999999999999`, não `0.1`. Isso apareceu num teste de animação e vai reaparecer em
  qualquer teste que conte passos até um limite redondo.
- **Exemplo de código em documentação apodrece sem ninguém ver.** Três trechos de `docs/` e da
  `spec.md` não compilavam, e nada no gate pega isso. O jeito de conferir é juntar os trechos num
  arquivo temporário dentro do projeto, rodar `npx tsc --noEmit` e apagar depois. Vale repetir
  sempre que a API pública mudar.
- **O teste de colisão do protótipo nunca foi executado.** O trecho documentado em
  `tutorialGeral/engine/14-testes-e-checklist.md` falha: mover 100 pixels de uma vez atravessa a
  parede sem tocá-la. A engine passou a fatiar o movimento em pedaços de meio tile por causa
  disso. Trate exemplo de código não executado como não verificado.
- **`realpath` devolve `ENOENT` para duas coisas diferentes:** caminho que não existe, e link
  simbólico cujo alvo não existe. Tratar as duas igual abriu uma fuga da pasta do projeto: a
  gravação seguia o link e escrevia fora. Quem separa é `lstat`, que enxerga o link em si.
  Foi o segundo furo da mesma cerca; o primeiro era não resolver os links do caminho ao gravar
  arquivo novo.
- **`test.skipIf` é decidido quando os testes são coletados, não quando rodam.** Uma condição
  calculada em `beforeAll` chega tarde, e o teste é pulado sempre, em silêncio. Descubra a
  capacidade no topo do arquivo.
- **No Windows, junction de pasta se cria sem privilégio; symlink de arquivo não.** Teste de
  fuga por link tem que usar junction, ou falha com `EPERM` em máquina comum.
- **Teste de segurança que pode passar vazio não vale nada.** A primeira versão dos testes de
  link fazia `return` quando não conseguia criar o link, e ficava verde sem asserção nenhuma.
- **O deny do `settings.json` funciona.** Uma tentativa de `rm -rf` num diretório temporário foi
  barrada pela regra do projeto. Para apagar algo de propósito, `rm` do arquivo e `rmdir` da
  pasta passam.

- **O `vs/nls` do Monaco 0.56 trava o carregamento.** Pedir a tradução pelo caminho oficial faz
  o carregador AMD esperar um `define` que o arquivo de mensagens não tem, e `editor.main`
  nunca chama de volta — sem erro nenhum, só uma tela vazia. O jeito que funciona é carregar
  `nls/lang/pt-br.js` como script comum antes do carregador: ele só preenche uma global.
- **O ESLint varria os 24 MB do Monaco copiado.** O gate foi de 15 s para minutos sem ninguém
  entender por quê. Pasta de terceiro em `public/` precisa entrar em `ignores`.
- **`?raw` não funciona neste Next.** `import x from './Arquivo.ts?raw'` devolve o **módulo
  compilado**, ignorando a query: o registro recebeu uma classe onde esperava texto, e o erro que
  apareceu foi "falta o export default", a três camadas de distância da causa. Os scripts do
  exemplo passaram a vir por `fetch` de `public/exemplo/`.
- **Importar o compilador estaticamente trava a página antes de ela existir.** Com o TypeScript
  no pacote inicial do editor, a hidratação não terminava e nenhum botão respondia, sem erro
  nenhum no console. Carregue peça grande por import dinâmico, na hora em que ela é usada.
- **A ferramenta de clique automatizado erra o alvo às vezes**, mesmo com a coordenada certa.
  Quando um clique "não faz nada" e o elemento está hidratado, clique pelo DOM antes de suspeitar
  do código.
- **Trocar uma validação frouxa por uma estrita quebra arquivo que já existe.** O `loop` da
  animação era lido como `raw.loop === true`, então `"loop": 1` virava `false` calado; agora
  é `asBoolean` e recusa a cena inteira. É melhor assim, mas é mudança de compatibilidade do
  formato, e mudança de compatibilidade se anota.
- **Campo de número controlado não deixa digitar negativo.** `"-"` sozinho não é número, o
  guarda descarta a tecla e o React reescreve o valor antigo. Guarde o texto sendo digitado e
  converta na saída.
- **Zerar "não salvo" depois de uma gravação assíncrona perde edição.** Entre serializar e o
  disco responder cabe um arrasto inteiro. Compare a cena gravada com a cena atual antes de
  limpar a marca.
- **Falhar ao abrir um projeto não pode fechar o que já estava aberto.** A primeira versão
  chamava `closed()` no `catch`, então um JSON quebrado em outra pasta descartava o trabalho
  em andamento.

- **Barra invertida não sobrevive ao heredoc do shell nesta máquina.** Buscar a sequência barra
  invertida e `n` dentro de um script node escrito por heredoc falhou várias vezes seguidas, sem erro visível: o trecho
  simplesmente não era achado. Ancore em linhas sem barra invertida, ou monte o texto com
  `String.fromCharCode`.
- **Teste que compara texto não prova que o texto compila.** O gerador de blocos passava em todos
  os testes de texto e gerava dois `onCollide` na mesma classe, que não compila. Quem pegou foi a
  revisão. Todo gerador precisa de ao menos um teste que passe a saída pelo compilador de verdade.

## Pendências conhecidas do editor

- **Não dá para criar** projeto, cena ou arquivo de script pelo editor: só editar o que já existe.
- **Não dá para começar um script em blocos pelo editor**: a aba só abre um `.blocos.json` que já
  existe ao lado do script.
- **Herança em círculo só é explicada quando o próprio arquivo fecha o círculo.** Se `Filho`
  herda de `Util.Base` e quem importou em círculo foi o `Util`, sai o "Class extends value
  undefined" cru, em inglês.
- **Dois sons com o mesmo nome e extensões diferentes**, `moeda.wav` e `moeda.mp3`, disputam o
  nome `moeda`, e o último da lista vence calado.
- **O `.tar.gz` do Linux gerado no Windows perde a permissão de execução.** O executável sai
  `-rw-r--r--`, porque o Windows não tem esse bit, e quem descompacta no Linux teria que dar
  `chmod +x`. Resolver na rodada 3, gravando o `.tar.gz` com os modos certos. O `chrome-sandbox`
  do Electron no Linux ainda não foi testado numa máquina de verdade.
- **A janela do jogo pode ser maior que a tela.** Ela nasce do tamanho do projeto vezes a
  ampliação; numa tela baixa aparece barra de rolagem.
- **O jogo exportado não tem política de segurança de conteúdo.** O registro de módulos roda o
  script com `new Function`, que exige `unsafe-eval`; uma CSP ainda limitaria o que o jogo busca
  na rede, e isso é decisão de produto.
- **Montagem pela metade.** Se a cópia dos dados falhar depois de a saída ser apagada, ela fica
  incompleta. A marca `.stealthy-exportacao` é gravada antes da cópia, e é ela que deixa a
  próxima montagem apagar a pasta; se nem a marca chegou, a mensagem diz qual pasta apagar.
- **O jogo exportado não tem tela cheia nem captura do mouse**, porque a casca nega toda
  permissão. O F11 também não funciona: sumiu junto com o menu (decisão 78). Liberar essas duas
  é decisão a tomar quando um jogo precisar.
- **O `out/` do Next leva o editor inteiro**, com Monaco, Blockly e `/exemplo`, e a casca serve
  tudo. A rodada 3 filtra o jogo para levar só a tela `/jogo`.
- **O save pode perder o último meio segundo** se o processo do jogo morrer sem fechar a
  janela, como numa queda de energia. Fechar normalmente grava tudo, e desligar o Windows com o
  jogo aberto passa pelo `session-end`, que também grava; no Linux o desligamento não é ouvido.
- **Reconhecer o jogo instalado pelo desinstalador depende do nome que o electron-builder dá a
  ele**, `Uninstall <nome>.exe`. Conferir na rodada 3, com o instalador de verdade.
- **Dois jogos instalados podem dividir o mesmo save.** A pasta do usuário vem do `userData` do
  Electron, que depende do nome do app, e hoje nenhum jogo exportado tem nome próprio. Na rodada
  3, cada jogo sai com nome e `appId` únicos, tirados do projeto.
- **A pasta travada não foi testada com pendrive de verdade.** O teste simula com uma pasta que
  não pode ser criada; a conferência real fica para o entregável da fase.
- **Se nem a pasta do usuário puder ser criada, o save fica só na memória** até o jogo fechar. O
  jogo abre e roda normalmente, e sai uma única mensagem em pt-BR no console, com a pasta; quem
  joga não vê aviso na janela (PL-4-01).
- **Menores 5, 6, 7, 8, 9 e 15 da auditoria do `PL-4-01` ficaram para depois**, por decisão do
  usuário em 2026-09-14, sem mexer em código (`PL-4-02`, T-4). São eles:
  - 5: o `isGameWindow` que `registerSaveChannels` recebe confere a janela (`event.sender`),
    mas não o quadro que mandou a mensagem, o `senderFrame` do Electron;
  - 6: um `read` logo depois de um `write` força a gravação, porque `readLatestSave` chama
    `writer.flush()` antes de ler;
  - 7: `writeFileSync` segue link simbólico no modo de desenvolvimento;
  - 8: a pasta de reserva `temp/stealthy-jogo` do modo repositório nunca é criada;
  - 9: um `save:write` que chega depois do `before-quit` se perde;
  - 15: os handlers de `registerSaveChannels` não têm teste, e a ligação entre `save:read` e
    `readLatestSave`, em `electron/game-main.cjs`, segue sem prova automática.
- **A primeira exportação precisa de internet**: o electron-builder baixa o Electron de cada
  sistema e o NSIS, e guarda para as próximas.
- **Trocar de aba descarta o desfazer dos blocos**, como o do editor de código: a área do Blockly
  é criada e destruída junto com o painel.
- **Fechar a aba ou a janela com texto não salvo perde tudo, sem pergunta.** Não há
  `beforeunload` em lugar nenhum. Antes da 3b só a cena estava em jogo; agora é código, e o
  custo subiu.
- **Salvar sobrescreve o disco sem conferir se ele mudou**, e isso agora vale para script também:
  editar um arquivo por fora com o projeto aberto e depois salvar apaga a edição externa calado.
- **Trocar de aba descarta o desfazer** do editor de código: os modelos do Monaco são criados e
  destruídos junto com o painel.
- **O editor aceita import mais fundo do que o runtime.** As declarações entram todas sob
  `node_modules/stelty/`, então `import { moveAndCollide } from 'stelty/Collision'` completa e
  passa na verificação de tipos, e só é recusado na hora de jogar. O conserto é emitir um
  `index.d.ts` achatado, ou registrar os módulos internos fora do alcance do resolvedor.
- **O erro de tipo do Monaco sai em inglês.** A interface dele está em pt-BR, mas a mensagem vem
  do compilador embutido, que não usa as mensagens traduzidas que o `compile.ts` carrega.
- **O projeto de exemplo existe em duas cópias**, `examples/projeto-exemplo/` e
  `public/exemplo/`, porque o Next só serve o que está em `public/`. Um teste garante que os
  scripts das duas são iguais; os assets ainda são cópia manual sem guarda.
- **O `stelty` que o script recebe é a instância viva da engine.** Um script que mexa no
  `prototype` de `Entity` contamina também a cena parada do editor, e o estrago sobrevive ao
  "Parar": o registro morre a cada partida, o módulo não. Isolamento de verdade, com iframe ou
  worker, é assunto da Fase 4.
- **Parar o jogo não desfaz o que o script criou fora da engine.** `setInterval`,
  `addEventListener` e afins seguem vivos em modo de edição. Está escrito na documentação.
- **Na rodada 3b o mesmo botão vai juntar script salvo com cena não salva:** os scripts vêm do
  disco, a cena vem do store do editor, que pode estar suja. Decidir o que "jogar" significa
  antes de o Monaco chegar.
- **O script do usuário roda com o mesmo poder da página.** Não há sandbox: a cerca é a pasta do
  projeto, no processo de sistema. Vale escrito porque a Fase 4 distribui projeto de terceiros.

Não travam a rodada 3, mas ficam registradas porque são perda silenciosa se esquecidas:

- **O `rawScene` é do momento da abertura.** Editar o JSON à mão com o editor aberto e depois
  salvar apaga a edição feita fora, sem aviso. Falta comparar o arquivo antes de gravar.
- **A gravação é direta, sem temp e rename.** Queda de energia no meio trunca a cena.
- **Fechar a aba com edição pendente não pergunta nada.** Só a troca de projeto pergunta.
- **Sprite que falha ao carregar não avisa ninguém**, só um `console.error`. O editor espera
  8 segundos e desiste, e a mensagem não chega ao console dele. O certo é a `Sprite` sinalizar
  o fim da tentativa, o que é mudança na API pública e precisa de aprovação.

## Pendências

Índice em [spec.md §8](spec.md#8-índice-de-pendências). Restam 8, todas de Fase 2 ou depois.
Nenhuma trava a Fase 1.

## Histórico

- **2026-09-09** — Harness desenhado por entrevista, revisado por banca independente
  (fidelidade ao projeto e segurança/custo), corrigido, scaffold escrito e validado, `git init`
  e primeiro commit.
- **2026-09-09** — Pendências 1 a 8 fechadas, com o código do protótipo lido antes de decidir.
  A API da engine passou a existir no papel: entidade, cena, colisão, ganchos e ponte com o
  React. Fase 1 liberada.
- **2026-09-09** — Fase 1 implementada em duas rodadas.

  **Rodada 1**, núcleo: `GameLoop`, `Input`, `Collision`, `Renderer`, `Scene`, `TileMap`,
  `Entity`, `defineEntity`, `Game` e a API pública. A revisão independente reprovou com 4
  bloqueios, entre eles `onCollide` chamado em entidade já morta e a varredura pulando entidade
  ao remover no meio do laço, que estourava. As correções introduziram outros 4, incluindo
  `onDestroy` engolido numa certa ordem de chamadas, também corrigidos. Cada um ganhou teste que
  falha se a correção voltar, e isso foi conferido revertendo cada correção uma a uma.

  **Rodada 2**, o resto: `Sprite`, `Animation`, `Sound`, a ponte React em `app/state/`, o
  `examples/pega-moedas`, a documentação inicial e os assets placeholder. A revisão aprovou sem
  bloqueios, com 14 atenções; foram corrigidas as que importavam, sobretudo os trechos de
  documentação que não compilavam, o som que seguia tocando depois de o jogo morrer, a mudança de
  escala destruindo a partida, e os identificadores do exemplo misturando idiomas.

  Verificado no navegador em `/exemplo`: anda, desliza na parede, para no limite do mapa, pega
  moeda com som, o HUD conta, o balão ancorado segue o personagem e a pausa congela o jogo.
  51 testes verdes.

- **2026-09-10** — Fase 3, primeira metade. As duas pendências fechadas por entrevista: mão única
  entre blocos e TS, e o conjunto mínimo do pega-moedas. A cena passou a carregar o som, mudança na
  API pública aprovada, porque sem ela o bloco "tocar som" não tinha código limpo para gerar. O
  gerador em `blocks/` trabalha sobre dado e é testado comparando texto escrito à mão. A revisão
  aprovou sem bloqueios, mas achou quatro casos de código gerado que não compila ou faz a coisa
  errada, como uma variável `x` jogando a entidade para a origem sem aviso; corrigidos, cada um
  com teste provado revertendo a correção. O projeto mudou para o repositório privado
  `Stelty-Engine`.

- **2026-09-10** — Fase 2, rodada 3b: o Monaco. Cópia local posta pelo `npm install`, abas
  Cena e Código, um modelo por script para um arquivo enxergar o outro, e as declarações da
  engine registradas como `node_modules/stelty`. Verificado no navegador: `this.move('texto', 0)`
  acusa o tipo errado contra a assinatura de verdade, e a dica mostra o JSDoc em pt-BR que a
  convenção do CLAUDE.md existe para produzir. Jogar passou a rodar o que está na tela: quebrar o
  script sem salvar e mandar jogar mostra o erro do texto editado. **Fase 2 fechada.**

- **2026-09-10** — Fase 2, rodada 3a: o script do usuário rodando. O compilador oficial do
  TypeScript, carregado sob demanda e falando pt-BR, mais um registro de módulos que resolve o
  `stelty` e os caminhos relativos entre os arquivos do projeto. A entidade passa a nascer da
  classe que o script dela exporta, e o `PreviewWalker` foi aposentado. Três descobertas caras
  no caminho: `?raw` não funciona neste Next, importar o compilador estaticamente trava a
  hidratação, e o clique automatizado erra o alvo. O caminho inteiro ficou preso em teste, com os
  arquivos de verdade do exemplo. 212 testes verdes.

- **2026-09-10** — Fase 2, rodada 2: as telas do editor. Cena parada com clique e arrasto,
  inspetor, lista da cena, painel de assets e console, com o estado dividido em Zustand, e a
  gravação de volta em disco. `Entity.visible` entrou na engine, aprovado pelo dono do projeto,
  e o `PreviewWalker` deixou de fingir invisibilidade com caixa de lado zero. A revisão
  independente **reprovou com 2 bloqueios**, os dois de perda silenciosa de trabalho: limpar a
  marca de não salvo depois de uma gravação que não incluía a última edição, e o `catch` do
  "abrir projeto" fechando o projeto que já estava aberto. Além deles, 25 atenções, das quais
  foram corrigidas as que mudavam o comportamento: mescla da forma de colisão na gravação,
  contorno que mentia sobre a caixa de colisão, campo de número que não aceitava negativo, cor
  padrão errada no balde, sincronização de cena inteira a cada quadro de arrasto, redesenho
  eterno quando um sprite falha, e a geometria do clique extraída para `app/editor/pick.ts` com
  teste. 177 testes verdes.

- **2026-09-10** — Fase 2, rodada 1: câmera, formato de projeto em disco e o IPC com a raiz
  imposta no processo de sistema. A revisão encontrou **duas fugas da pasta do projeto** em
  rodadas seguidas, as duas na mesma função: gravar arquivo novo através de um link de pasta, e
  depois gravar através de um link **pendurado**, cujo alvo ainda não existe. As duas foram
  fechadas e cada uma tem teste que falha se a correção voltar. A regra de nome de arquivo, que
  estava duplicada e discordante entre o leitor e a cerca, virou um módulo só. 127 testes verdes,
  nenhum pulado.

- **2026-09-12** — Fase 3, segunda metade: a aba Blocos. Blockly 13.3 por cópia local, peças como
  JSON puro, montagem inteira no `.blocos.json`, e a mão única decidida ao abrir a aba. O exemplo
  ficou misturado: herói em TypeScript, moeda em blocos. Abrir a aba marcava "não salvo" à toa,
  achado no navegador e corrigido. A revisão aprovou com 5 importantes (arquivo de blocos malformado
  derrubando o editor, aviso falso de peças incompletas, peça desativada gerando código, erro do
  Blockly em inglês, doc de import em círculo prometendo demais), todos corrigidos com prova por
  reversão. Commit `2cd7af6`, no GitHub. 309 testes.

- **2026-09-13** — Stelty virou **Stealthy** em tudo: import, peças, ponte, protocolo, pacote,
  textos e harness (48 arquivos). Commit `40982b1`, no GitHub.

- **2026-09-13** — Fase 4, rodada 1: o jogo roda sozinho. electron-builder instalado e testado à mão
  (instalador e pasta do Windows, `.tar.gz` do Linux saem do Windows, mas o executável do Linux
  perde o bit de execução). Next em export estático, registro de módulos rodando JavaScript já
  compilado, tela `/jogo`, casca Electron própria com protocolo `stealthy-game://`. A revisão
  **bloqueou**: a montagem dos dados podia apagar a pasta do projeto ou qualquer pasta escolhida.
  Corrigido com cerca por caminho real e marca `.stealthy-exportacao`, mais trava de navegação,
  permissões negadas, recusa de atalhos e argumentos lidos direito; tudo provado por reversão.
  Commit `e7bf424`, enviado ao GitHub em 2026-09-14. 342 testes.

- **2026-09-13/14** — Fase 4, rodada 2: o save. `Save` na engine (API pública nova), `game-save.cjs`
  e preload próprio na casca, peças de save nos blocos, doc `07-save.md`. Provado na casca: o save
  passa de 1 para 2 aberturas. A primeira revisão apontou Ctrl+R desfazendo o save, falha de disco
  derrubando o jogo e o save do jogo instalado sumindo ao desinstalar; o usuário decidiu que jogo
  instalado grava na pasta do usuário, e tudo foi corrigido. A segunda revisão aprovou com 3
  importantes e 4 menores, que viraram o pedido do `PL-4-01`. **Sem commit.** 385 testes.

- **2026-09-14** — Diagnóstico do Claude Code (`/doctor`): plugins de Delphi/Firebird desligados no
  escopo de usuário (cada projeto liga os seus), trechos deriváveis tirados do `CLAUDE.md`, Claude
  Code atualizado para 2.1.270.

- **2026-09-14** — O trabalho passou a ser organizado **como empresa** (decisões 79 a 81): equipe de
  Planejamento com planos em `planos/` no formato de `planos/MODELO.md` (inspirado nos planos do
  LegisFacil, adaptado), 5 equipes de área, Auditoria independente, 48 agentes e 3 workflows
  (`planejamento`, `equipe`, `auditoria`). A estreia não rodou: a sessão que criou os agentes não os
  enxerga, e o workflow falhou cinco vezes com "agent type not found" antes de qualquer agente
  trabalhar. O pedido do `PL-4-01` ficou gravado para uma sessão nova, e o jeito de trabalhar foi
  registrado em `.claude/como-trabalhamos.md`.

- **2026-09-14** — Primeira volta completa da empresa. O `PL-4-01`, com os achados da segunda
  revisão do save, foi planejado, aprovado e executado, e a auditoria independente saiu
  **APROVADO COM ATENÇÕES**: 0 bloqueios, 5 importantes e 21 menores. Ela avisou que a rodada 2
  não tem plano próprio. Os achados viraram o `PL-4-02`, que o planejamento só fechou na segunda
  tentativa, consolidado pelo chefe depois do limite de 2 voltas. O usuário escolheu os menores
  que entram, deixou 5, 6, 7, 8, 9 e 15 como pendência, dispensou plano retroativo da rodada 2,
  decidiu a leitura que falha (decisão 82) e aprovou o plano. No mesmo dia rodaram a Electron
  (a leitura que falha, a marca de não lido e o BOM em `game-save.cjs`), a Engine (a ordem de
  `stop` e `afterFrame` no `Game`) e a Blocos (testes de chave vazia), estas duas aprovadas. Os
  testes da Electron foram interrompidos no meio, quando o usuário pausou a execução.
- **2026-09-22** — `PL-4-02` retomado. Os testes do save no disco foram conferidos e aprovados;
  a única mudança foi trocar o BOM literal, invisível no código do teste do BOM, pelo escape
  `\uFEFF`, para o teste não ficar verde à toa se alguém o apagar. Depois a Documentação
  atualizou este arquivo, o `plan.md`, o guia do save e a `spec.md` §7. Faltam o gate do chefe, a
  auditoria e o fechamento do plano. **Sem commit.**
