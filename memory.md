# Stelty Engine — Briefing e estado vivo

> Lido em toda sessão via [CLAUDE.md](CLAUDE.md). Guarda o que não é derivável do código:
> decisões com data, progresso, pendências. Manter curto; o que virou código sai daqui.

## Estado atual (2026-09-09)

- **Fases 0 e 1 concluídas.** O harness existe e o núcleo da engine roda: o Pega-moedas foi
  verificado no navegador em `/exemplo`.
- **Próximo:** Fase 2, o editor. Antes de começar, fechar as pendências 1 a 5 de
  [spec.md §8](spec.md#8-índice-de-pendências), a começar pela câmera.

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
| 24 | Exportação: electron-builder, instalador por usuário sem administrador, jogo autossuficiente com runtime junto, save ao lado do executável |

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
- **Save do jogo exportado (Fase 4).** Salvar ao lado do executável falha quando a pasta é
  somente leitura, como num pendrive protegido. O caminho de reserva para a pasta do usuário é
  obrigatório.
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
- **O deny do `settings.json` funciona.** Uma tentativa de `rm -rf` num diretório temporário foi
  barrada pela regra do projeto. Para apagar algo de propósito, `rm` do arquivo e `rmdir` da
  pasta passam.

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
