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
| Papel do HTML | Ver §3.2. Canvas 2D desenha o mundo; HUD, menus e telas são HTML sobre ele |
| Entrega do jogo | Desktop. Exportação web fora do MVP |
| Repositório | Um app Next único com pastas por camada. Sem monorepo |
| Render | Canvas 2D puro. Sem PixiJS nem WebGL |
| Blocos | Blockly, base do próprio Scratch 3 |
| Ferramental | npm · TypeScript strict · ESLint · Vitest · Husky pre-commit. Sem Prettier |
| Idiomas | Código em inglês; UI, docs e mensagens em pt-BR |
| Formatação | Aspas simples, sem ponto-e-vírgula, 2 espaços |

Herdados do protótipo, não decididos em entrevista, revisáveis na Fase 2: **Zustand** para
estado de interface e **Tailwind** para estilo.

## 3. Arquitetura

### 3.1 Camadas

Editor (React/Next, `app/`), ponte (Zustand, `app/state/`), engine (TS puro, `engine/`). Blocos
(`blocks/`) geram TS que usa só a API pública. A casca Electron (`electron/`) fornece janela,
disco e IPC; o app roda no navegador sem ela.

Regra central: o estado do jogo vive nas classes da engine, fora do React. A engine publica no
store só quando algo mudou, e o React nunca lê a engine dentro do frame.

### 3.2 Papel do HTML (Decidido, 2026-09-09)

A experiência-alvo é a de um projeto Next. O Canvas 2D desenha o mundo do jogo: cenário,
entidades, sprites. HUD, menus, diálogos, inventário e telas de início e fim são HTML e CSS
posicionados por cima do canvas, escritos pelo usuário como escreveria um componente.

A engine oferece a camada de sobreposição e o vínculo entre o estado do jogo e o DOM. O que não
está decidido é a **forma** desse vínculo.

**Pendente:** como o usuário declara a sobreposição (componente React? template HTML? elemento
ancorado a uma entidade?); como o estado do jogo chega ao DOM sem re-render por frame; se
elementos HTML podem ser posicionados em coordenadas de mundo, acompanhando a câmera.

### 3.3 Engine — módulos (Fase 1)

**Decidido:** os módulos abaixo existem porque há arquivo correspondente em
`../SteltyProject/app/game/` para extrair e generalizar.

| Módulo | Responsabilidade | Origem real |
|---|---|---|
| `GameLoop` | passo fixo; quando atualiza, quando desenha; pausa ao perder foco | `GameLoop.ts` |
| `Input` | teclado e mouse viram ações nomeadas | `Controls.ts` |
| `Collision` | AABB e movimento resolvendo um eixo por vez; funções puras | `Collision.ts` |
| `Renderer` | pinta no Canvas 2D; só lê | `Renderer.ts` |
| `settings` | números ajustáveis | `settings.ts` |
| `types` | tipos compartilhados | `types.ts` |

`engine/index.ts` é a única API pública. O que é do jogo stealth, como guarda, nível de alerta e
visão, não entra na engine.

**Pendente:**
- Forma da API pública: classes que o usuário estende, funções e composição, ou os dois.
- Como o container de cena e a entidade se chamam e se dividem. No protótipo, `World` e `Player`
  são específicos e `Entity` é só uma interface de dados, não uma classe com comportamento.
- Ciclo de vida da entidade visível ao usuário e como o script dele se liga a ela.
- Se `Camera` e `Sprite`/`Animation` entram na Fase 1. Hoje são tutoriais do protótipo em
  `tutorialGeral/adicionando/`, não código existente.
- Se há sistema de eventos entre entidades, e qual forma.
- Se áudio básico entra na Fase 1.
- Que colisão a engine oferece além de AABB.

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

1. Forma do vínculo entre estado do jogo e HTML sobreposto (§3.2)
2. Forma da API pública da engine (§3.3)
3. Nome e divisão do container de cena e da entidade (§3.3)
4. Ciclo de vida da entidade e ligação com o script do usuário (§3.3)
5. `Camera` e `Sprite`/`Animation` entram na Fase 1? (§3.3)
6. Eventos entre entidades (§3.3)
7. Áudio na Fase 1? (§3.3)
8. Colisão além de AABB (§3.3)
9. Canais IPC (§3.4)
10. Forma do projeto do usuário em disco, schema e serialização (§4)
11. Execução do TS do usuário no editor (§5)
12. Alternância entre blocos e TS: uma via ou duas (§6)
13. Conjunto inicial de blocos (§6)
14. Export estático do Next e assinatura do executável (§7)
15. Confirmar ou substituir Zustand e Tailwind, herdados do protótipo (§2)

Cada pendência é fechada por decisão explícita do dono do projeto e registrada em
[memory.md](memory.md) com data.
