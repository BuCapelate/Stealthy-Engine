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
**Zustand**, que a Fase 1 mostrou ser desnecessário e hoje está no `package.json` sem nenhum
import. Tirar ou manter é decisão da Fase 2 (pendência 5).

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
  já compara o valor antes de re-renderizar.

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

### 3.4 Electron

**Decidido:** `main.cjs` para janela e disco, `preload.cjs` com `contextBridge`,
`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. IPC por canais nomeados.
`backgroundThrottling: false` para o loop não cair ao perder o foco. A janela só carrega a
origem própria, e links externos abrem no navegador do sistema.

**Pendente:** lista de canais IPC (Fase 2).

## 4. Formato de projeto do usuário (Fase 2)

**Pendente, inteiro.** Um jogo precisa de uma forma em disco, mas ela não foi decidida: pasta com
manifesto e assets ao lado, ou arquivo único. Junto vêm o schema do manifesto, a serialização da
cena, onde ficam os scripts gerados por blocos e como se distinguem dos escritos à mão, e o
versionamento do formato. Decidir no início da Fase 2, antes de qualquer código de IPC.

## 5. Execução do código do usuário (Fase 2)

**Pendente:** como o TS escrito pelo usuário é compilado e executado dentro do editor.
Candidatos: `typescript.transpileModule`, esbuild-wasm, sucrase. Sem essa decisão, não adicionar
dependência.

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

As oito primeiras foram fechadas em 2026-09-09 e viraram §3.2 e §3.3. Restam:

1. Câmera: desenho da API e conversão de coordenadas (Fase 2)
2. Canais IPC (§3.4, Fase 2)
3. Forma do projeto do usuário em disco, schema e serialização (§4, Fase 2)
4. Execução do TS do usuário no editor (§5, Fase 2)
5. Confirmar ou substituir Zustand e Tailwind, herdados do protótipo (§2, Fase 2). A Fase 1
   mostrou que a ponte React não precisa de Zustand; a dependência segue no `package.json` sem
   uso, e a decisão de tirar ou manter é da Fase 2
6. Alternância entre blocos e TS: uma via ou duas (§6, Fase 3)
7. Conjunto inicial de blocos (§6, Fase 3)
8. Export estático do Next e assinatura do executável (§7, Fase 4)

Nenhuma delas trava a Fase 1. Cada pendência é fechada por decisão explícita do dono do projeto
e registrada em [memory.md](memory.md) com data.
