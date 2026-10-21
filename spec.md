# Stealthy Engine — Especificação técnica

> Detalha o que o [CLAUDE.md](CLAUDE.md) resume. Cada item é **Decidido**, com data, ou
> **Pendente**. Pendente significa que a decisão ainda não foi tomada: **não implementar
> assumindo uma resposta**.

## 1. Objetivo

App desktop (Electron) com editor e runtime de jogos 2D no mesmo lugar. O usuário programa em
TypeScript + HTML, ou em blocos estilo Scratch que geram o mesmo TS. Prioridades, nesta ordem:
simples de programar, fácil de aprender, rápido, intuitivo. Somente 2D. O jogo exportado roda
sem a engine instalada.

## 2. Decisões fixadas (2026-09-09)

| Tema | Decisão |
|---|---|
| Forma do produto | Um app Electron único: editor e runtime no mesmo repositório |
| Origem do código | Extrair e generalizar `../SteltyProject/app/game/` |
| Público | Quem já programa um pouco. TS + HTML é o modo principal; blocos são alternativa |
| Papel do HTML | Ver §3.2 |
| Entrega do jogo | Desktop. Exportação web fora do MVP |
| Repositório | Um app Next único com pastas por camada. Sem monorepo |
| Render | Canvas 2D puro. Sem PixiJS nem WebGL |
| Blocos | Blockly, base do próprio Scratch 3 |
| Ferramental | npm · TypeScript strict · ESLint · Vitest · Husky pre-commit. Sem Prettier |
| Idiomas | Código em inglês; UI, docs e mensagens em pt-BR |
| Formatação | Aspas simples, sem ponto-e-vírgula, 2 espaços |

Herdados do protótipo, não decididos em entrevista: **Tailwind** para estilo, em uso, e
**Zustand**, que a Fase 1 mostrou ser desnecessário na ponte com o jogo. Na rodada 2 da Fase 2 ele
ficou, com um lugar definido: o estado que os painéis do editor dividem, e nada do caminho do
quadro.

## 3. Arquitetura

### 3.1 Camadas

Editor (React/Next, `app/`), ponte (`app/state/`), engine (TS puro, `engine/`). Blocos
(`blocks/`) geram TS que usa só a API pública. A casca Electron (`electron/`) fornece janela,
disco e IPC; o app roda no navegador sem ela.

Regra central: o estado do jogo vive nas classes da engine, fora do React. A engine publica no
store só quando algo mudou, e o React nunca lê a engine dentro do frame.

### 3.2 Papel do HTML (Decidido em 2026-09-09)

A experiência-alvo é a de um projeto Next. O Canvas 2D desenha o mundo do jogo: cenário,
entidades, sprites. HUD, menus, diálogos, inventário e telas de início e fim são HTML e CSS
escritos pelo usuário como componentes React comuns.

Duas formas de ligar HTML ao jogo, ambas na Fase 1:

**HUD em tela.** Um hook seletor lê estado do jogo e só re-renderiza quando aquele valor muda.
Nunca a cada frame.

```tsx
import { useGame } from '@/app/state'

export function Hud() {
  const health = useGame((game: MyGame) => game.player.health)
  return <div className="hud">Vida: {health}</div>
}
```

**Elemento ancorado a uma entidade.** Segue a posição da entidade sozinho, sem o usuário
calcular coordenada.

```tsx
import { Anchored } from '@/app/state'

<Anchored to={npc} offsetY={-24}>
  <div className="balao">Ei, você aí!</div>
</Anchored>
```

Como a Fase 1 não tem câmera (§3.3), o ancorado converte posição de mundo para posição de tela
diretamente. Quando a câmera entrar, essa conversão passa a considerá-la, sem mudar a API.

### 3.3 Engine — API pública e módulos da Fase 1 (Decidido em 2026-09-09)

#### Declarar uma entidade: duas formas, uma classe

Ambas produzem uma classe. `defineEntity` monta uma classe por baixo dos panos, para que
`new Player(...)` e `other instanceof Bullet` funcionem igual nos dois casos. Existe um só
modelo mental; a forma de função é apenas menos cerimônia.

```ts
import { Entity, defineEntity, box, circle } from 'stealthy'

export class Player extends Entity {
  hitbox = box(10, 6)
  speed = 80

  update(step: number) {
    const dirX = this.input.axis('left', 'right')
    const dirY = this.input.axis('up', 'down')
    this.move(dirX * this.speed * step, dirY * this.speed * step)
  }
}

export const Coin = defineEntity({
  hitbox: box(8, 8),
  update() {},
})
```

#### Ganchos da entidade

Quatro: `onStart()`, `update(step)`, `onCollide(other)` e `onDestroy()`. A decisão de 2026-09-09
dizia «três, e só três», sem o `onStart`; ela não vale mais.

O construtor continua sendo o lugar de **configurar a entidade**: hitbox, cor, velocidade. O
`onStart` é o lugar de **montar o que depende da cena**, como achar outras entidades com
`this.scene.find`, porque quando o construtor roda a entidade ainda não foi posta na cena. Ele roda
**uma vez**, antes do primeiro `update` da entidade, e `hasStarted` vira verdadeiro antes de ele ser
chamado (`engine/Scene.ts`, `start`). Quem nasce dentro de um `update` recebe o `onStart` ainda
nesse passo, antes dos contatos, e o `update` dela fica para o passo seguinte; quem nasce dentro de
um `onCollide` entra inteira no passo seguinte. Em nenhum caso o `onStart` chega depois de um
`onCollide` da própria entidade. Se o `onStart` mata a própria entidade, ela não recebe `update`.
Entidade já morta (`alive === false`) não é iniciada.

`destroy()` marca a entidade como morta. A cena remove entre passos, nunca no meio do laço.
Essa regra vem do protótipo e evita o bug clássico de mexer no array durante a iteração.

```ts
export class Enemy extends Entity {
  hitbox = box(10, 6)
  health = 30

  update(step: number) {
    this.move(-20 * step, 0)
  }

  onCollide(other: Entity) {
    if (other instanceof Bullet) {
      this.health -= 10
      if (this.health <= 0) this.destroy()
    }
  }

  onDestroy() {
    this.scene.add(new Explosion(this.x, this.y))
  }
}
```

#### Cena e mapa: separados

A cena guarda a lista de entidades, mais o teclado e o som que elas usam. Mapa de tiles é um objeto que se adiciona à
cena como qualquer outra coisa, então jogo sem tiles não carrega o conceito.

```ts
const scene = new Scene()

scene.add(new TileMap(mapa, { tileSize: 16 }))
scene.add(new Player(160, 120))
```

A colisão continua sem conhecer nem a cena nem o mapa: a cena pergunta ao `TileMap` se um tile é
parede e passa a resposta adiante, como o protótipo já faz com `isWall`.

#### Colisão: retângulo e círculo

`box(width, height)` e `circle(radius)`, com deslocamento opcional em relação à posição da
entidade. A engine resolve retângulo contra retângulo, círculo contra círculo e retângulo contra
círculo. Movimento contra parede resolve um eixo por vez, que é o que faz deslizar em vez de
grudar.

```ts
for (const target of scene.overlapping(bomb)) {
  target.damage(50)
}
```

#### Módulos da Fase 1

| Módulo | Responsabilidade | Origem |
|---|---|---|
| `GameLoop` | passo fixo; quando atualiza, quando desenha; `pause`/`resume` (ver a pausa, em aberto, abaixo) | `GameLoop.ts` |
| `Input` | teclado e mouse viram ações nomeadas | `Controls.ts` |
| `Collision` | retângulo e círculo; movimento eixo a eixo; funções puras | `Collision.ts`, ampliado |
| `Renderer` | pinta no Canvas 2D; só lê | `Renderer.ts`, generalizado |
| `Scene` | lista de entidades, remoção entre passos, buscas, ordem de desenho por camada | `World.ts`, generalizado |
| `Entity` | classe base com `onStart`, `update`, `onCollide`, `onDestroy`; `layer`, `hasStarted`, `game` | `types.ts` e `Player.ts` |
| `random` | sorteio com semente, repetível, com estado que cabe no save | novo |
| `TileMap` | grade de tiles, resposta de parede, desenho | extraído de `World.ts` |
| `Sprite` / `Animation` | folha de sprites, quadros, tempo por quadro | novo |
| `Sound` | tocar efeito, tocar música em laço, volume, parar | novo |
| `settings` | números ajustáveis | `settings.ts` |
| `types` | tipos compartilhados | `types.ts` |

`engine/index.ts` é a única API pública, e cada símbolo exportado leva JSDoc de uma linha em
pt-BR. O que é do jogo stealth, como guarda, nível de alerta e visão, não entra na engine.

Três decisões que a implementação fechou, todas em 2026-09-09:

- **`Sound`, não `Audio`.** `Audio` já é um nome do navegador, e `new Audio(url)` é idiom comum.
  Uma classe da engine com esse nome sombrearia o global no arquivo de quem a importa. `Animation`
  fica como está: colide com um nome do navegador também, mas quase ninguém usa aquele.
- **Campo com `clone()` é copiado por entidade.** Em `defineEntity`, array e objeto literal já
  eram copiados. `Animation` ganhou `clone()` e entra na mesma regra, porque animação
  compartilhada avançaria uma vez por entidade que a usa. `Sprite` continua compartilhado de
  propósito, para a imagem carregar uma vez só.
- **A ponte React mora em `app/state/`.** `engine/` não pode importar React, então `useGame`,
  `useGameInstance`, `Anchored` e `GameCanvas` ficam na camada que o CLAUDE.md já designa como a
  ponte. Não usam Zustand: `useSyncExternalStore` sobre o `subscribe` do próprio jogo resolve, e
  já compara o valor antes de re-renderizar. O Zustand do editor é outro assunto, e não toca nisto.

#### O canal de erro do laço (2026-09-26, decisão 93)

`GameOptions` ganhou `onError?: (place: string, error: unknown) => void`. O laço absorve o erro
que escapa do passo, de quem observa o jogo e da gravação do save, para um `this.nada.x` num
script não matar o quadro seguinte; o `place` é a frase em pt-BR que diz onde. Sem o callback, o
comportamento é o de antes, um `console.error`; **com o callback, o console não sai** — ele é o
padrão de quem não passa nada. Quem liga o editor e o jogo exportado é `app/`, de fora: o editor
manda o erro para o console do editor e para o jogo, e o jogo exportado para a frase que quem joga
vê. A engine continua sem conhecer React, Next nem Electron.

O JSDoc de `SaveStorage.write` deixou de mandar engolir erro: **erro que escapa dali é registrado**,
pelo mesmo canal, **e a mudança continua marcada para a gravação seguinte**.

#### Trocar de cena, encerrar, pausar e sortear (registrado em 2026-10-19, PL-5-01 e PL-5-03)

Superfície pública nova, toda exportada por `engine/index.ts`. Cada símbolo é conferido no módulo
que o define:

| Símbolo | Onde | O que é |
|---|---|---|
| `SceneLoader` | `Game.ts` (tipo) | `(name: string, scene: Scene) => void`: quem povoa a cena nova |
| `Game.setSceneLoader(loader)` | `Game.ts` | registra o carregador; sem ele, trocar de cena é erro |
| `Game.goToScene(name)` | `Game.ts` | pede a troca; nome vazio ou que não é texto lança na hora |
| `Game.restartScene()` | `Game.ts` | `goToScene` com o nome de agora; lança se o jogo não sabe o nome |
| `Game.sceneName` | `Game.ts` | o nome da cena de agora (`''` se o jogo não recebeu `sceneName`) |
| `Game.quit()` | `Game.ts` | grava o save e chama `onQuit`; sem `onQuit`, chama `stop()` |
| `Game.pause()`, `resume()`, `isPaused` | `Game.ts` | repassam à pausa do `GameLoop` (ver a pausa, abaixo) |
| `Game.random` | `Game.ts` | o sorteio do jogo, um `Random` |
| `GameOptions.sceneName`, `seed`, `onQuit` | `Game.ts` | nome da cena inicial, semente, gancho de encerrar |
| `createRandom(seed)` e o tipo `Random` | `random.ts` | `next()`, `int(min, max)`, `getState()`, `setState(state)` |
| `Entity.layer` | `Entity.ts` | camada de desenho; maior aparece por cima |
| `Entity.hasStarted` | `Entity.ts` | verdadeiro depois do `onStart` |
| `DEFAULT_LAYER` (0), `DEFAULT_SEED` (1) | `settings.ts` | os padrões das duas coisas acima |

**O que a entidade enxerga do jogo é `EntityGame`** (`Entity.ts`), com seis membros e só eles:
`isPaused`, `goToScene`, `restartScene`, `pause`, `resume` e `quit`. `sceneName`, `random` e
`setSceneLoader` são de `Game`, não de `EntityGame`: de dentro de um script, `this.game.sceneName` e
`this.game.random` não compilam. `Scene.game` leva o jogo à entidade, e uma `Scene` montada sem
jogo recebe um que não faz nada (`NO_GAME`).

**A troca de cena** (`Game.applyPendingScene`):

- `goToScene` só guarda o nome. A troca roda **entre passos**, em dois pontos do quadro: antes do
  `update` e no `afterFrame`. O segundo existe porque o `update` não roda com o jogo pausado, e
  sem ele a troca pedida de uma pausa não aconteceria. Duas chamadas no mesmo passo: vale a última.
- Desmonta a cena velha com `Scene.dispose()`, que chama `onDestroy` de cada entidade (e de quem
  nasceu dentro de um `onDestroy`); `sound.silence()` cala o que toca sem esquecer os sons
  carregados; a câmera solta o alvo e perde o limite manual; a pausa é desfeita, então **a cena
  nova nasce andando**.
- A cena nova é instalada **antes** de o carregador rodar, para que ele, lendo `game.scene`, veja a
  nova. Depois do carregador, o estado do sorteio é anotado no save.
- Erro do carregador, falta de carregador ou `onDestroy` que lança passam pelo canal `onError` do
  laço, com o lugar em pt-BR. Um `onDestroy` que lança não cancela a troca.
- Quem registra o carregador em `app/` é `ProjectGame` (`app/project/load.ts`), a partir das
  cenas do `projeto.json`. Cena pedida que não está lá dá erro em pt-BR que nomeia a cena e lista as
  que existem; `sceneName` do jogo vem do `startScene` do projeto.

**Encerrar.** `quit()` grava o save **antes** de chamar o gancho, porque quem hospeda pode fechar a
janela dentro dele. `onQuit` que lança passa pelo `onError`. Hoje só o editor registra o gancho
(`Play.tsx`: para a prévia, escreve no console «O jogo chamou quit(): a prévia parou.» e mostra um
aviso no lugar do canvas). **O jogo exportado não registra `onQuit`** (`app/jogo/page.tsx`), então
nele `quit()` para o laço e deixa a janela aberta. Fechar o aplicativo a partir do jogo exportado
é **não definido**.

**Pausa: em aberto, e o estado de hoje é uma armadilha.** Fatos do código, sem promessa:

- `engine/GameLoop.ts:85-91` roda o `update` só quando não está pausado. Com o jogo pausado nenhum
  `update` de entidade roda, então **o script não consegue se despausar**: a tecla que chamaria
  `resume()` nunca é lida. `game.pause()` chamado de dentro de um script congela sem volta.
- Quem despausa hoje precisa estar fora da cena. No editor, a barra de Pausar/Continuar lê a
  pausa real do jogo (`app/editor/pauseWatch.ts`) e despausa. No jogo exportado
  `app/jogo/page.tsx` monta o `GameCanvas` **sem `children`**, que é o slot de HUD
  (`app/state/GameCanvas.tsx`), então não há HTML por onde chamar `resume()`.
- Trocar de cena despausa (acima), mas o pedido de troca também precisa vir de quem ainda roda.
- O conserto planejado, aprovado pelo usuário em plano próprio, **move a pausa do `GameLoop` para
  a `Scene`**. O desenho dele não está decidido aqui e esta seção não o antecipa.

Até o conserto, a pausa não é recurso a ensinar: a página
`docs/usando/08-trocar-de-cena-e-sorteio.md` a descreve só atrás de um aviso. **O exemplo
`examples/duas-cenas` ainda pausa de dentro do `update`** (`entidades.ts`, no `Heroi`), a receita que este
parágrafo descreve como armadilha, e será corrigido junto do `planos/PL-5-05-pausa-na-cena.md`.
`Game.pause()`, `resume()` e `isPaused` existem e funcionam como o
JSDoc diz; o que falta é o caminho de volta para o script.

**Sorteio.** `createRandom(seed)` devolve um gerador de estado de 32 bits sem sinal (o passo do
`mulberry32`): a mesma semente dá a mesma sequência. Semente que não é número finito lança; `int`
exige inteiros com `min <= max` e inclui os dois extremos. `next()` e `int()` não alocam, para
poderem rodar no `update`. `Game.random` nasce de `GameOptions.seed` (ou `DEFAULT_SEED`) e **o
estado que está no save vence a semente**: carregar um save continua a sequência de onde parou.
O `projeto.json` não tem campo de semente, logo `game.random` de um projeto do editor começa
sempre em `DEFAULT_SEED`; um campo para isso é **não definido**.

**Chave reservada do save: `stealthy.random`** (`engine/Game.ts`, `RANDOM_STATE_KEY`). É o estado do
`game.random`, um número, e entra no contrato do arquivo de save: quem abre o `save.json` de um
jogo que sorteou encontra essa chave que o jogo não escreveu. Regras:

- Só é gravada quando o estado **mudou** desde a última marca. Jogo que nunca sorteia não cria
  save nem chave por causa dela.
- É escrita ao fim de uma troca de cena, em `quit()` e em `stop()`, e sai pelo mesmo caminho de
  qualquer `save.set`.
- Se a chave existia e sumiu por um `save.clear()` (um «novo jogo»), a engine **não a
  ressuscita** com o estado já avançado: a partida nova recomeça na semente.
- O prefixo `stealthy.` é a reserva: um jogo que guarde `random` por conta própria não colide.
  Outras chaves com esse prefixo são **não definidas**.
- O `createRandom` que o script cria por conta própria **não** vai ao save sozinho; quem quiser
  continuidade guarda o `getState()` e devolve com `setState()`.

**Camada de desenho.** `Entity.layer` (padrão `DEFAULT_LAYER`, 0) ordena o desenho: camada maior
fica por cima, e dentro da mesma camada vale a ordem de entrada na cena. A ordem é mantida por
inserção ordenada (`Scene.ts`, `insertIntoDrawOrder` e `sortDrawOrder`). Mudar `layer` reordena no passo seguinte; com o jogo
pausado, nada muda.

#### O que ficou deliberadamente de fora da Fase 1

- **Câmera.** O mundo da Fase 1 cabe numa tela. Entra na Fase 2, junto do editor, e a API do
  elemento ancorado já foi desenhada para absorvê-la sem mudar.
- **Sistema de eventos.** Entidades se falam por referência direta e por busca na cena; o
  `onCollide` cobre o caso mais comum, e o React lê estado pelo hook seletor. Som de evento
  pontual é tocado direto, chamando o áudio dentro do `onCollide`. Revisitar apenas se a
  ausência doer de verdade, nunca por completude.
- **Física.** Sem Box2D, Rapier ou equivalente, conforme o fora de escopo do CLAUDE.md.
- **Lançar raio contra o mapa.** Linha de visão e mira precisam disso, mas é o item mais caro da
  colisão. Entra quando houver comportamento de IA pedindo.
- **ECS e agrupamento de objetos.** A página de entidades do protótipo é explícita: não começar
  por aí, não fazer antes de precisar.

### 3.4 Câmera (Fase 2) — Decidido em 2026-09-09

A câmera segue uma entidade e trava nas bordas, para nunca mostrar o vazio de fora do mapa.

```ts
game.camera.follow(this.player)
game.camera.bounds = { x: 0, y: 0, width: 640, height: 480 }
```

Os limites saem do `TileMap` da cena quando houver um. Quem desenha desconta a câmera; o
`Anchored` do HUD também, sem mudar a API que já existe. Sem suavização e sem zoom: zoom
fracionário borra arte em pixel, e suavização precisa respeitar o passo fixo para não tremer.

### 3.5 Electron e o alcance no disco (Decidido em 2026-09-09)

`main.cjs` para janela e disco, `preload.cjs` com `contextBridge`, `contextIsolation: true`,
`nodeIntegration: false`, `sandbox: true`. `backgroundThrottling: false` para o loop não cair ao
perder o foco. A janela só carrega a origem própria, e links externos abrem no navegador do
sistema.

**O processo de sistema só aceita caminhos abaixo da pasta do projeto aberto.** Essa é a
fronteira, e ela é imposta no `main.cjs`, não pedida ao código do renderer. A engine existe para
as pessoas trocarem jogos, e um projeto baixado traz scripts que o editor vai executar: sem esse
limite, um script alcança a máquina inteira.

Canais previstos, todos validando a raiz antes de tocar em disco:

| Canal | O que faz |
|---|---|
| `project:pick` | abre o seletor de pasta e passa a ser a nova raiz |
| `project:read` | lê o manifesto e a lista de cenas e scripts |
| `project:writeFile` | grava um arquivo de texto dentro da raiz |
| `project:readFile` | lê um arquivo de texto dentro da raiz |
| `project:listAssets` | lista o que existe em `assets/` |
| `project:assetUrl` | devolve uma URL que o navegador consegue carregar |

No navegador, sem Electron, o editor cai num armazenamento em memória, para `npm run dev`
continuar servindo ao trabalho de interface. Salvar de verdade só existe no app.

**A casca do editor tem guarda próprio (registrado em 2026-10-19, PL-5-01).** A frase «a janela
só carrega a origem própria» ficou pequena para o que a casca faz hoje, então vai escrito aqui. Na
engine empacotada quem serve a interface é um **esquema próprio privilegiado**, `stealthy-editor`,
com **host único** `editor` — qualquer outro host é recusado antes de tocar no disco
(`electron/editor-site.cjs`). Ele existe porque `app/editor/monaco.ts` pede `/monaco/vs` e
`/types/stealthy` por caminho absoluto, e em `file://` a barra do começo cai na raiz do disco. As
**permissões são uma lista vazia**, e a resposta padrão é negar, pelos **dois** handlers —
`setPermissionRequestHandler`, que responde ao pedido assíncrono, e `setPermissionCheckHandler`,
que responde à consulta síncrona; ligar só um deixaria metade da superfície aberta
(`electron/editor-guards.cjs`). O detalhe que importa é a forma: por ser **padrão-nega**, e não
uma lista de recusadas, **permissão que o Chromium acrescentar no futuro também cai**, sem ninguém
mexer no código. A **navegação é presa em três eventos** — `will-navigate`,
`will-frame-navigate` e `will-redirect` —, os três com a mesma função, porque `will-navigate` não
dispara para quadro filho e o redirecionamento acontece depois dele: só com ele, um `iframe` ou um
302 sairia do site sem passar pelo guarda. A comparação é por **protocolo e host, nunca por
origem**, porque sob esquema próprio a origem é a string `"null"`, e comparar origem faria
`stealthy-asset://` e qualquer outro esquema próprio passarem.

**A política de segurança de conteúdo vale nos dois modos de abrir o editor.** Na engine
empacotada ela entra na resposta do esquema próprio; em `npm run desktop`, quem serve as páginas é
o servidor do Next, que não manda política nenhuma, e aí ela entra no cabeçalho da resposta. A de
desenvolvimento é **a mesma do pacote mais uma única folga, dita por nome**: `connect-src` ganha o
`ws://` do host da própria página, que é o socket de recarga do Next, de loopback. **Quem decide
é o endereço da janela, dentro do guarda, e não um sinalizador de dev** — host que não é loopback
não recebe cabeçalho nenhum. O alvo da política é o script do projeto, que pela §1 do CLAUDE.md
pode ter vindo de outra pessoa e é avaliado por `new Function` no mesmo realm da página:
`connect-src` sem a internet fecha `fetch`, `XMLHttpRequest` e WebSocket para fora, e
`frame-src 'none'` fecha a página remota embutida. `'unsafe-inline'` e `'unsafe-eval'` não são
folga de conveniência: são requisito do que já roda — os `<script>` sem nonce que o `next build`
grava e o `new Function` do registro de módulos.

**O que a política NÃO fecha, e sem o que este registro mentiria.** `window.open` não passa por
`connect-src` nenhum, e o `setWindowOpenHandler` do `main.cjs` entrega endereço `http:`/`https:`
ao navegador do sistema. **O caminho de janela nova fica por fora da política**, logo ela não vale
como cerca de vazamento, e fechá-lo é assunto de plano próprio — não há decisão aqui.

**Duas lacunas da casca do jogo exportado, registradas junto para não parecerem resolvidas.**
`electron/game-main.cjs` **não manda política de segurança de conteúdo nenhuma**, e é justamente
ele que roda script de terceiro na máquina de quem joga; a pendência está na lista de abertas do
§8 desde 2026-09-13, e segue sem solução decidida. O que limita a exposição hoje não é política, é
a estreiteza da ponte: `electron/game-preload.cjs` expõe **só** `save`, com `read` e `write` de
texto JSON e sem caminho nenhum vindo do jogo. Nada aqui decide como fechar as duas.

## 4. Formato de projeto do usuário (Fase 2) — Decidido em 2026-09-09

Um jogo é uma **pasta**, em texto legível, para dar para versionar no git, trocar um sprite pelo
explorador de arquivos e abrir os scripts em qualquer editor.

```
MeuJogo/
  projeto.json      versão do formato, nome, id, ícone, tamanho da tela, ampliação,
                    teclas, lista de cenas e cena inicial
  cenas/
    fase1.json      entidades, posições, mapa de tiles
  scripts/
    Player.ts       o que o usuário escreve
  assets/
    heroi.png
    moeda.wav
```

**Decidido em 2026-09-10:** o schema de `projeto.json` e de uma cena, e o número de versão do
formato, fecharam na rodada 1 da Fase 2. O schema vive no código que lê e grava, em
`app/project/` (ver §8).

**O `id` do jogo (mudança de formato, 2026-09-26, decisão 94).** O `projeto.json` ganhou o campo
`id`: a **identidade do jogo exportado**, da qual saem o `appId` e a pasta de save do jogo
instalado (§7). O `name` passa a ser só o que aparece na tela. O campo é **opcional na leitura**,
para os projetos que existem hoje continuarem abrindo, e **preservado na gravação** — o editor
não o apaga ao salvar, e projeto que não tem `id` continua sem ele no arquivo. A forma é validada
na borda de leitura, como qualquer campo do manifesto, e o `id` fora dela é recusado com uma frase
que nomeia `projeto.id`. Quem semeia o campo é a exportação, uma vez, e grava o valor de volta.

**O ícone do jogo (mudança de formato, 2026-10-06).** O `projeto.json` ganhou o campo `icon`: o
**nome de um arquivo dentro de `assets/`, e não um caminho**. `assets/heroi.png`, `../senhas.png` e
`C:\Windows\icone.ico` são recusados na leitura, e o campo passa pelo mesmo `asSafeName` dos outros
nomes de arquivo do manifesto. O motivo não é de estilo: pela §1 do CLAUDE.md a engine abre o
projeto de **outra pessoa**, então o `projeto.json` é **contrato público** e entrada não
confiável, e `app/project/validate.ts` é borda de **segurança**, não só de formato — sem essa
regra o campo apontaria para fora da pasta do projeto. O campo é **opcional na leitura**: projeto
sem ícone abre sem erro e nenhum ícone é inventado; e **preservado na gravação**, como o `id`.

**O `FORMAT_VERSION` fica em 1.** Campo opcional não quebra a leitura do que já existe, e subir a
versão faria o estrago ao contrário: a borda recusa formato maior do que ela lê, logo toda engine
já distribuída passaria a recusar projeto cuja única novidade é ter ícone.

**A compatibilidade, e o que o código garante hoje.** Nada no editor reescreve o `projeto.json`:
**Salvar** grava a cena e os scripts, e só. O **único** escritor do manifesto é a semente do `id`,
na exportação, e ela parte do JSON **cru** do arquivo: acrescenta a linha do `id` e, quando a
inserção não confere, reserializa o objeto que acabou de ler. Nos dois caminhos **a chave que ela
não conhece passa intacta**, então um `icon` escrito à mão não se perde ao salvar nem ao exportar.

**O risco que sobra, num formato que viaja entre usuários**, é o de um escritor futuro que remonte
o manifesto a partir dos campos que conhece: ele apagaria o `icon` do arquivo **calado**, sem erro
e sem aviso, e quem recebeu o projeto de outra pessoa o devolveria sem o ícone. Daí a regra para
quem escrever o próximo: **gravar a partir do texto lido**, e não de um objeto montado com os
campos conhecidos. Hoje nenhum caminho do repositório grava o manifesto do segundo jeito.

## 5. Execução do código do usuário (Fase 2) — Decidido em 2026-09-09

O compilador oficial do **TypeScript**, que já está no projeto e pesa 2,4 MB. Foi escolhido por
ser o único candidato que **também verifica tipos**: o mesmo componente que roda o jogo consegue
dizer ao usuário que ele errou antes de rodar. esbuild-wasm e sucrase só apagam os tipos, e
custam 13,9 MB e sintaxe parcial, respectivamente. Como o app já carrega o runtime do Electron,
tamanho não é o critério que seria na web.

O usuário escreve **import normal**, como em qualquer projeto TypeScript:

```ts
import { Entity, box } from 'stealthy'
```

**Como o `stealthy` é resolvido (Decidido em 2026-09-10).** Por um **registro de módulos**
próprio, em `app/project/ModuleRegistry.ts`, e não pelo mapa de importação do navegador. Cada
arquivo do usuário é compilado para CommonJS e avaliado uma vez; o `require` que o registro
entrega devolve a API pública da engine para `stealthy` e os outros arquivos do projeto para
caminho relativo. Importar qualquer outra coisa é recusado com uma frase que diz o que vale.

**Arquivos que se importam um ao outro (Decidido em 2026-09-10, feito em 2026-09-11).** São
aceitos, como num projeto TypeScript comum: quem pede um arquivo que ainda está sendo avaliado
recebe o que ele exportou até ali, que é o que o CommonJS faz. Em blocos o círculo é o jeito
natural de montar — o herói filtra a moeda e a moeda filtra o herói.

O caso que não fecha é um herdar do outro com `extends`, porque a classe ainda não existe quando
o círculo passa por ela. Esse o registro detecta e explica em pt-BR, dizendo qual é o círculo,
em vez de deixar passar o "extends value undefined" do navegador.

Escolhido em cima da alternativa nativa porque não depende de recurso do navegador, roda igual
no editor, no aplicativo e no jogo exportado da Fase 4, e mantém o erro apontando para o `.ts`
que a pessoa escreveu, em vez de para uma URL `blob:`.

**Onde compila (Decidido em 2026-09-10).** No próprio editor, junto do Monaco, e não no processo
de sistema. Uma cópia só do compilador serve o autocomplete e a execução, e `npm run dev`
continua rodando o fluxo inteiro no navegador. O compilador entra por import dinâmico, quando o
usuário manda jogar: carregá-lo junto com a página trava a interface antes de ela existir.

**O que um script é.** Um arquivo em `scripts/` que exporta como `default` uma classe de
entidade, nas duas formas que a engine já tem. A entidade da cena aponta para ele pelo campo
`script`. O script manda no comportamento e nos padrões; o arquivo da cena manda na posição e
no que aquela cópia tem de diferente.

## 5.1 O editor de código (Fase 2) — Decidido em 2026-09-09

**Monaco**, o editor do VS Code. Escolhido porque traz autocomplete e erro de tipo sobre a API da
engine, e mostra o JSDoc em pt-BR que cada símbolo exportado já carrega. É a dependência mais
pesada do projeto, e é o que mais serve ao objetivo de ser fácil de aprender.

**Como ele entra (Decidido em 2026-09-10).** Cópia local em `public/monaco`, posta pelo
`npm install`, carregada pelo AMD do próprio Monaco. Não é CDN, porque o aplicativo tem que
abrir sem internet, e não é o empacotador, porque o Monaco carrega os próprios workers por
caminho. São 24 MB, fora do git.

**Como ele conhece a engine.** As declarações são geradas por `npm run types` a partir de
`engine/` e registradas como se fossem `node_modules/stealthy`: assim o `import ... from 'stealthy'`
resolve pela regra de sempre. Entram no git, e `npm run check` refaz e compara — arquivo gerado
que ninguém confere vira autocomplete mentindo.

**O que "Jogar" roda (Decidido em 2026-09-10).** O que está na tela, salvo ou não: cena e scripts
saem da memória do editor. É o laço curto de mudar uma linha e ver o efeito.

## 6. Blocos (Fase 3)

**Decidido:** Blockly integrado ao editor, blocos definidos sobre a API pública da engine,
gerando TS legível, com o usuário alternando entre blocos e TS.

**Alternância: mão única (Decidido em 2026-09-10).** Blocos geram TypeScript. Editar o TS à mão
é uma **porta de saída**, não uma ponte: aquele arquivo deixa de ser regenerado a partir dos
blocos, e o editor avisa antes de desconectar.

Escolhido em cima da mão dupla porque ler TS de volta prenderia o que o usuário escreve a um
subconjunto que o leitor entende, e qualquer coisa fora dele quebraria a volta — caro e frágil.
E em cima de "blocos como fonte" porque o jogo tem que continuar sendo TypeScript de verdade em
disco, legível e versionável, que é o §4.

**O arquivo de blocos não é apagado** quando o usuário desconecta. Ele fica, o editor marca o
script como desconectado, e os blocos seguem visíveis. Apagar trabalho do usuário para manter
uma invariante nossa é o tipo de troca que este projeto não faz.

**Conjunto inicial: o mínimo do exemplo (Decidido em 2026-09-10).** O que basta para refazer o
pega-moedas: `update`, ler tecla, mover com colisão, quando encostar, destruir, variável e som.
Nada além. Ver o gerador funcionando de ponta a ponta vale mais que trinta blocos que ninguém
usou ainda. *(Substituído em 2026-10-19, no parágrafo abaixo. Este fica como registro do que se
decidiu e por quê; o conjunto de hoje é o do parágrafo seguinte.)*

**Conjunto de hoje: condicional, comparação e conta (Decidido em
2026-10-19, PL-5-02; substitui o conjunto inicial acima).** Sem condicional, comparação nem
conta os blocos não expressavam regra nenhuma, e a promessa de serem um caminho de verdade até o
fim ficava falsa. O conjunto do exemplo continua todo lá, e ganhou **sete peças**: `se`,
`se/senão`, `comparar`, `e/ou`, `não`, `verdadeiro/falso` e `conta` (soma, subtração,
multiplicação e divisão). Na caixa entram em duas categorias novas, **Lógica** (as seis primeiras)
e **Contas** (`conta` e o número), em `blocks/definitions.ts`. No modelo, `blocks/model.ts`, o
`Statement` ganha `if` com `body` e `otherwise`, o `Value` ganha `arithmetic`, e nasce o tipo
`Condition`, com `compare`, `logic`, `not` e `boolean`: condição não é valor, e o encaixe de uma no
buraco da outra é conferido pelo tipo do buraco (`Boolean` ou `Number`) no Blockly.

Duas regras de geração ficam decididas aqui, porque quem mexer em `blocks/generate.ts` as quebra
sem perceber:

- **Parêntese só onde muda o sentido.** Sai da tabela `LEVEL` e de mais nada: o de dentro ganha
  parêntese quando se cola mais frouxo que o de fora. O lado direito de um operador pede um nível
  acima do esquerdo, porque a associatividade é para a esquerda e `a - (b - c)` não é `a - b - c`.
  Conta dentro de comparação nunca ganha parêntese (`this.vida - 1 < 0`), e `(this.vida + 1) * step`
  ganha só o necessário. Parêntese sobrando é código que ninguém escreveria à mão, e faltando é
  código que compila dizendo outra coisa. Na mesma linha de legibilidade, um `se` sozinho dentro do
  senão sai como `else if`, ramo que não gera nada nunca vira bloco vazio, e `se` só com senão sai
  como `if (!condição)`, sem `!!` (`elseToCode`, `ifToCode` e `negate`).
- **Dividir por um 0 escrito na peça é recusado na montagem.** A varredura `dividesByZero`, com
  `dividesByZeroInCondition` e `dividesByZeroIn`, anda por qualquer profundidade, inclusive dentro
  de `se` e de condição, e `validate` falha com uma frase que diz o script e o que trocar. Dividir
  por zero dá `Infinity`: a entidade sai da tela e nada no jogo reclama. **Só o zero escrito é
  visível:** divisor que é variável, teclado ou valor do save só se conhece rodando, e recusá-lo na
  montagem travaria jogo que funciona.

Isto fecha a falta de condicional, comparação e aritmética. **Não fecha a promessa inteira:** a
família `game` (pausar, trocar de cena, reiniciar e encerrar) segue sem bloco, e está na tabela de
abertas do §8.

**Como o TS gerado roda:** pelo mesmo caminho de qualquer script, o registro de módulos do §5.
Blocos não ganham execução própria.

## 7. Exportação (Fase 4) — Decidido em 2026-09-09

- **Ferramenta:** electron-builder.
- **Formato:** instalador por usuário, gravando na pasta do próprio usuário. Não exige
  administrador. O jogo também sai em pasta, que pode ser copiada, inclusive para um pendrive, e
  roda em outro PC levando o progresso junto. Copiar a pasta instalada leva o jogo, mas não o
  progresso, que fica na pasta do usuário.
- **Autossuficiência:** cada jogo exportado carrega o runtime junto. Quem recebe não instala
  mais nada, ao custo de 150 MB a 250 MB por jogo.
- **Identidade por jogo (decidido em 2026-09-24, revisto em 2026-09-26 pela decisão 94):** cada
  jogo exportado sai com `appId` e `productName` próprios **quando o `id` de cada projeto é
  próprio** (ver o parágrafo seguinte para quando não é). É o que permite a trava de instância
  única por jogo (abrir o mesmo jogo duas vezes traz a janela existente à frente, em vez de abrir
  outra) e o que a pasta de save do jogo instalado, abaixo, deriva. A trava do Chromium é por
  pasta do sistema e é requisitada depois de a casca trocar a pasta do usuário. Por isso ela só é
  pedida quando o jogo tem pasta própria (`decideInstance`, em `electron/game-instance-lock.cjs`).
  Jogo que não a conseguiu (identidade ausente, recusada ou pasta negada) **não recebe trava
  nenhuma**, porque pedi-la na pasta que todos os jogos dividem valeria entre jogos diferentes e
  faria o segundo jogo aberto fechar sozinho; duas cópias dele podem ficar abertas ao mesmo
  tempo, gravando o mesmo save. **O `appId` sai do `id` do
  `projeto.json` (§4), não do nome:** ele é `com.stealthy.jogo.<id>`, com o `id` na forma
  `<slug>-<8 hexadecimais>`. Só o `productName` continua saindo do nome, e renomear o jogo passou a
  mudar só ele. Projeto que ainda não tem `id` recebe, na primeira exportação, exatamente o
  `<slug>-<digest>` que o nome produzia antes, e esse valor é gravado de volta no `projeto.json`:
  por isso o `appId` de um jogo já distribuído **não muda um byte** e ninguém perde save — o
  exemplo medido é `com.stealthy.jogo.projeto-de-exemplo-468e3465`. **Limite conhecido:** como a
  semeadura é função pura do nome, dois projetos distintos de mesmo nome, nenhum com `id`, recebem
  o mesmo `id`, o mesmo `appId`, a mesma pasta de save e a mesma trava; e copiar a pasta de um
  projeto leva o `id` do original junto. O `id` é que separa dois jogos, não o nome; a saída hoje é
  manual (apagar a linha do `id` da cópia antes da primeira exportação e trocar o nome). A forma
  vive num lugar só,
  `electron/game-app-id.cjs`, de onde a casca e a exportação (`tools/game-identity.mjs`) leem: a
  exportação falha alto quando o `appId` que gerou não casa com a forma ou quando o prefixo diverge
  do `build.appId` do `package.json`, e a casca aceita só essa forma, com teto de comprimento.
  Identidade recusada é **registrada**, com o valor saneado na mensagem, e antes caía sem aviso na
  pasta compartilhada. Todo jogo que acaba sem pasta própria, seja por identidade ausente (jogo
  exportado antes dela), recusada ou pasta negada, escreve no console, ao abrir, o motivo e as
  duas consequências (save junto com o dos outros jogos e ausência da trava); a leitura do
  manifesto de um jogo antigo é quieta, mas esse aviso não. O sufixo de 8 hexadecimais é o que mantém fora nome de app alheio e
  nome que o Windows reserva para dispositivo, sem precisar de lista de nomes proibidos.
- **Save:** o jogo em pasta grava ao lado do executável, para o progresso acompanhar a pasta
  copiada; o jogo instalado grava na pasta do usuário no sistema, **própria de cada jogo**,
  derivada do `appId` (revisto em 2026-09-14 e de novo em 2026-09-24, ver o Save abaixo). Se ao
  lado do executável não der para gravar, como num pendrive protegido contra gravação, cai para a
  pasta do usuário. Esse caminho de reserva é obrigatório, não opcional. Se nem a pasta do usuário
  aceitar gravar, o jogo segue, mas o save fica só na memória até o jogo fechar.

**Como o jogo exportado roda (Decidido em 2026-09-13).**
- **Export estático do Next**, com `output: 'export'`. O projeto não tem rota de API nem nada
  renderizado no servidor, então nada se perde. `assetPrefix` não foi preciso: as páginas são
  servidas por um protocolo próprio do Electron, `stealthy-game://jogo/`, e os caminhos
  absolutos do Next funcionam como num site.
- **Sem assinatura** por enquanto. O Windows mostra o aviso do SmartScreen na primeira vez.
- **Scripts compilados na exportação.** O jogo leva o JavaScript no `jogo.json`, e não o
  compilador. Roda pelo mesmo registro de módulos do editor, com `ModuleRegistry.fromCompiled`.
  As opções de compilação moram em `app/project/compilerOptions.json`, para o editor e a
  exportação gerarem o mesmo código.
- **Casca separada da do editor**, em `electron/game-main.cjs`: sem canal de disco, sem pasta
  de projeto e com toda permissão de dispositivo negada. Do disco, o jogo lê só, e só para
  leitura, as páginas e os dados que vieram junto. A rede continua ao alcance, como numa página:
  limitar isso com uma política de segurança de conteúdo é decisão ainda não tomada. Negar toda
  permissão inclui tela cheia e captura do mouse, e sem menu some também o F11: se um jogo
  precisar delas, liberar essas duas é decisão a tomar junto.
- **Quem exporta:** um botão no editor, rodando do repositório. Um editor instalável, que leve o
  electron-builder dentro, fica para depois da Fase 4.
- **Sistemas:** Windows, com instalador por usuário e pasta, e Linux em `.tar.gz`. Os dois saem
  do Windows; o AppImage exigiria Linux ou Docker, e o save nunca ficaria ao lado dele.
- **Save:** chave e valor pela cena, `this.scene.save.get` e `.set`, com número, texto ou
  verdadeiro/falso. `get` devolve o padrão também quando o valor guardado é de outro tipo.
  Guardar só marca a mudança; o jogo grava no máximo uma vez por quadro, e a casca junta as
  gravações de meio segundo numa só, grava por temporário e troca, e grava o que faltar ao
  fechar. Quem grava entra pelas opções do jogo (`SaveStorage`): a engine não conhece disco.
  Na casca, o jogo em pasta grava o `save.json` ao lado do executável; o jogo instalado grava
  na pasta do usuário, porque desinstalar e atualizar apagam a pasta de instalação (decidido em
  2026-09-14). Essa pasta do usuário é **própria de cada jogo**, derivada do `appId` (decisão
  revista em 2026-09-24, ver §7 acima). **Um jogo nunca lê o save de outro jogo: sem save na
  pasta dele, começa do zero.** A única leitura fora da pasta própria é do save **deste mesmo
  jogo**, o que ele gravou ao lado do executável: quando a gravação caiu para a pasta do usuário e
  essa pasta ainda não tem save, vale o `save.json` que está ao lado do executável — é o pendrive
  travado achando o progresso que este jogo deixou ali de quando dava para gravar (`readSave`, em
  `electron/game-save.cjs`). É reserva do próprio save, nunca herança de outro jogo. Jogo em
  pasta não tem essa reserva: a única pasta dele é a que já foi lida. Dois jogos acabam no mesmo
  `save.json` por um caminho diferente, que também não é herança: quando a pasta é a mesma para os
  dois — mesmo `id`, ou nenhum dos dois com pasta própria e ambos na compartilhada, como diz o
  limite conhecido acima. **Não existe migração de save**: a leitura da pasta que todos os jogos
  dividiam e a marca `save.migrado.json` saíram do
  código em 2026-09-30, porque nenhum jogo foi distribuído antes de a identidade por jogo existir
  e não havia save nenhum a herdar (ver memory.md). A casca reconhece o instalado pelo
  desinstalador que o instalador deixa ao lado do executável. Pasta onde não dá para gravar
  também cai para a do usuário. Save estragado é posto de lado sem cobrir um anterior, e o jogo
  começa do zero. Save que não deu para ler, preso
  por outro programa, fica onde está, e o jogo também começa do zero; antes da primeira gravação
  por cima, o original é copiado com o nome de save estragado, mesmo que estivesse bom, e se a
  cópia falhar o jogo não grava por cima e tenta de novo na gravação seguinte. O BOM no começo do
  arquivo é aceito na leitura. Save aceito é JSON de objeto de até 1 MB, e o temporário da
  gravação leva o pid, para duas cópias do mesmo jogo não trocarem o save pela metade uma da
  outra. Dentro do editor o save dura só a partida. Nos blocos, só números. **O arquivo de save tem
  uma chave reservada, `stealthy.random`**, que é o estado do sorteio do jogo e que a engine, e não
  o usuário, escreve; as regras dela estão em §3.3, «Trocar de cena, encerrar, pausar e sortear». O
  `save.json` de um jogo que sorteia tem, portanto, uma chave que o jogo não gravou; ler o arquivo
  não deve tratá-la como lixo.

## 8. Índice de pendências

Fechadas, e onde cada uma virou decisão escrita:

| Quando | O que fechou | Virou |
|---|---|---|
| 2026-09-09 | As oito da Fase 1 | §3.2 e §3.3 |
| 2026-09-09 | As cinco que travavam a Fase 2 | §3.4, §3.5, §4, §5 e §5.1 |
| 2026-09-10 | Schema de `projeto.json` e de uma cena | §4, mais o código de `app/project/` |
| 2026-09-10 | Como o `stealthy` é resolvido | §5 |
| 2026-09-10 | Alternância entre blocos e TS, e o conjunto inicial | §6 |
| 2026-09-13 | Export estático do Next e assinatura do executável | §7 |
| 2026-09-24 | Identidade por jogo (`appId`/`productName`) e pasta de save própria de cada jogo, revisando a decisão 77 | §7 |
| 2026-09-26 | Identidade do jogo por `id` estável no `projeto.json`, e o canal de erro do laço por `onError` | §3.3, §4 e §7 |
| 2026-10-06 | Ícone do jogo por `icon` no `projeto.json`, como nome de asset e com o formato em 1 | §4 |
| 2026-10-19 | Condicional, comparação e conta nos blocos, com a regra de parêntese e a recusa de divisor 0 escrito na peça; **substitui o conjunto inicial de 2026-09-10** (a linha dele acima fica como histórico) | §6 |

Abertas, esperando decisão do dono do projeto:

| Desde | O que falta decidir | Onde está descrita |
|---|---|---|
| 2026-09-13 | Limitar com política de segurança de conteúdo a rede que o jogo exportado alcança | §7 |
| 2026-09-13 | Liberar tela cheia, captura do mouse e F11 no jogo exportado, se algum jogo precisar | §7 |

As duas primeiras são da Fase 4 e não travam nada do que já está feito. **As cinco seguintes são
achados da auditoria de 2026-10-08, registrados em 2026-10-19, sem solução decidida aqui.** A
da pausa já tem plano próprio autorizado; as outras ainda não têm plano.

| Desde | O que falta | Onde está descrita |
|---|---|---|
| 2026-10-19 | O **jogo exportado não tem slot de HUD**: `app/jogo/page.tsx` passa `GameCanvas` sem `children` (`app/state/GameCanvas.tsx` documenta `children` como HUD, menus e elementos ancorados). Nenhum jogo exportado pode ter menu, diálogo ou tela de fim de fase em HTML, que é o modelo do §3.2. É a mais grave das abertas | §3.2 e §3.3 |
| 2026-10-19 | A **pausa do script é armadilha**: `engine/GameLoop.ts:85-91` pula o `update` pausado, e o script não se despausa. Plano próprio autorizado; a pausa sai do `GameLoop` e vai para a `Scene` | §3.3 |
| 2026-10-19 | A **família `game` falta nos blocos**: `pause`, `goToScene`, `restartScene` e `quit` não aparecem em nenhum dos 10 arquivos de `blocks/` (testes inclusos). A troca de cena só existe em TypeScript, então a promessa dos dois caminhos segue quebrada por esse motivo, por motivo diferente do que o CLAUDE.md §1 descreve hoje | §6 |
| 2026-10-19 | **O aviso de fechar a janela não existe no aplicativo**: `electron/main.cjs` não escuta `close` nem `will-prevent-unload`, então `warnsOnUnload(true)` devolve `false` (`app/editor/unsavedGuard.ts`) e quem digita um script e clica no X perde tudo calado; no navegador, é avisado | §3.5 |
| 2026-10-19 | Fechar o aplicativo a partir do jogo exportado: o `onQuit` não é registrado em `app/jogo/page.tsx`, e `quit()` só para o laço | §3.3 |

Cada pendência é fechada por decisão explícita do dono do projeto e registrada em
[memory.md](memory.md) com data.
