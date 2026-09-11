# Stelty Engine — Especificação técnica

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
import { Entity, defineEntity, box, circle } from 'stelty-engine'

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

Três, e só três: `update(step)`, `onCollide(other)` e `onDestroy()`. A criação fica no
construtor, que a linguagem já oferece.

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

A cena guarda uma lista de entidades e nada mais. Mapa de tiles é um objeto que se adiciona à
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
| `GameLoop` | passo fixo; quando atualiza, quando desenha; pausa ao perder foco | `GameLoop.ts` |
| `Input` | teclado e mouse viram ações nomeadas | `Controls.ts` |
| `Collision` | retângulo e círculo; movimento eixo a eixo; funções puras | `Collision.ts`, ampliado |
| `Renderer` | pinta no Canvas 2D; só lê | `Renderer.ts`, generalizado |
| `Scene` | lista de entidades, remoção entre passos, buscas | `World.ts`, generalizado |
| `Entity` | classe base com `update`, `onCollide`, `onDestroy` | `types.ts` e `Player.ts` |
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

## 4. Formato de projeto do usuário (Fase 2) — Decidido em 2026-09-09

Um jogo é uma **pasta**, em texto legível, para dar para versionar no git, trocar um sprite pelo
explorador de arquivos e abrir os scripts em qualquer editor.

```
MeuJogo/
  projeto.json      nome, tamanho da tela, teclas, lista de cenas
  cenas/
    fase1.json      entidades, posições, mapa de tiles
  scripts/
    Player.ts       o que o usuário escreve
  assets/
    heroi.png
    moeda.wav
```

**Pendente:** o schema exato de `projeto.json` e de uma cena, e o número de versão do formato.
Fecham na rodada 1 da Fase 2, junto com o código que lê e grava.

## 5. Execução do código do usuário (Fase 2) — Decidido em 2026-09-09

O compilador oficial do **TypeScript**, que já está no projeto e pesa 2,4 MB. Foi escolhido por
ser o único candidato que **também verifica tipos**: o mesmo componente que roda o jogo consegue
dizer ao usuário que ele errou antes de rodar. esbuild-wasm e sucrase só apagam os tipos, e
custam 13,9 MB e sintaxe parcial, respectivamente. Como o app já carrega o runtime do Electron,
tamanho não é o critério que seria na web.

O usuário escreve **import normal**, como em qualquer projeto TypeScript:

```ts
import { Entity, box } from 'stelty'
```

**Como o `stelty` é resolvido (Decidido em 2026-09-10).** Por um **registro de módulos**
próprio, em `app/project/ModuleRegistry.ts`, e não pelo mapa de importação do navegador. Cada
arquivo do usuário é compilado para CommonJS e avaliado uma vez; o `require` que o registro
entrega devolve a API pública da engine para `stelty` e os outros arquivos do projeto para
caminho relativo. Importar qualquer outra coisa é recusado com uma frase que diz o que vale.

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
`engine/` e registradas como se fossem `node_modules/stelty`: assim o `import ... from 'stelty'`
resolve pela regra de sempre. Entram no git, e `npm run check` refaz e compara — arquivo gerado
que ninguém confere vira autocomplete mentindo.

**O que "Jogar" roda (Decidido em 2026-09-10).** O que está na tela, salvo ou não: cena e scripts
saem da memória do editor. É o laço curto de mudar uma linha e ver o efeito.

## 6. Blocos (Fase 3)

**Decidido:** Blockly integrado ao editor, blocos definidos sobre a API pública da engine,
gerando TS legível, com o usuário alternando entre blocos e TS.

**Pendente:** se a alternância é só de blocos para TS, com o TS editado à mão deixando de ter
blocos, ou bidirecional; conjunto inicial de blocos; como o TS gerado é executado, o que depende
do §5.

## 7. Exportação (Fase 4) — Decidido em 2026-09-09

- **Ferramenta:** electron-builder.
- **Formato:** instalador por usuário, gravando na pasta do próprio usuário. Não exige
  administrador. A pasta instalada pode ser copiada, inclusive para um pendrive, e roda em outro
  PC.
- **Autossuficiência:** cada jogo exportado carrega o runtime junto. Quem recebe não instala
  mais nada, ao custo de 150 MB a 250 MB por jogo.
- **Save:** ao lado do executável, para o progresso acompanhar a pasta copiada. Se a pasta for
  somente leitura, como num pendrive protegido contra gravação, cai para a pasta do usuário no
  sistema. Esse caminho de reserva é obrigatório, não opcional.

**Pendente:** se o Next usará export estático, com `output: 'export'` e `assetPrefix`, o que
implica perder rotas de API e renderização no servidor; se o executável será assinado.

## 8. Índice de pendências

Fechadas em 2026-09-09: as oito da Fase 1, que viraram §3.2 e §3.3, e as cinco que travavam a
Fase 2, que viraram §3.4, §3.5, §4, §5 e §5.1. Restam:

Fechadas depois: o schema de `projeto.json` e de uma cena, em 2026-09-10, que virou o §4 e o
código de `app/project/`; e a resolução do `stelty`, em 2026-09-10, que virou o §5. Restam:

1. Alternância entre blocos e TS: uma via ou duas (§6, Fase 3)
2. Conjunto inicial de blocos (§6, Fase 3)
3. Export estático do Next e assinatura do executável (§7, Fase 4)

Cada pendência é fechada por decisão explícita do dono do projeto e registrada em
[memory.md](memory.md) com data.
