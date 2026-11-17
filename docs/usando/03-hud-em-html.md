# 03 — HUD em HTML

O mundo do jogo é desenhado no canvas. Placar, menus, diálogos e telas de fim são **HTML e CSS
comuns**, escritos como qualquer componente. É por isso que programar aqui parece fazer um
projeto Next.

## O placar

```tsx
'use client'
import { useGame } from '@/app/state'
import type { MeuJogo } from './MeuJogo'

export function Placar() {
  const moedas = useGame((jogo: MeuJogo) => jogo.player.coins)
  return <div className="hud">Moedas: {moedas}</div>
}
```

`useGame` recebe um seletor e devolve o valor. O componente **só re-renderiza quando aquele valor
muda**, nunca a cada quadro. Um jogo a 60 quadros por segundo com um placar que muda dez vezes
na partida re-renderiza dez vezes, não trinta e seis mil.

Repare no `(jogo: MeuJogo)`: é a anotação que diz ao TypeScript qual é o seu jogo. Sem ela, o
seletor só enxerga o que todo `Game` tem, e `jogo.player` não compila.

Uma regra para não escorregar: **devolva número, texto ou booleano**. Um seletor que monta objeto
novo a cada leitura re-renderiza sempre, porque o objeto nunca é igual ao anterior.

```tsx
// ruim: objeto novo a cada quadro
const pos = useGame((jogo: MeuJogo) => ({ x: jogo.player.x, y: jogo.player.y }))

// bom: dois valores simples
const x = useGame((jogo: MeuJogo) => jogo.player.x)
const y = useGame((jogo: MeuJogo) => jogo.player.y)
```

## Onde o HUD mora

Tudo que você põe dentro de `<GameCanvas>` vira uma camada sobre o canvas:

```tsx
<GameCanvas create={create} scale={3}>
  <Placar />
</GameCanvas>
```

A camada não recebe cliques por padrão, para o canvas continuar recebendo os seus. Um botão que
precise ser clicado pede isso de volta:

```tsx
<button className="pointer-events-auto" onClick={...}>Som</button>
```

> **Aviso: não escreva a HUD do seu jogo ainda. Nada desta página funciona num projeto.**
> Duas razões, e as duas valem tanto no editor quanto no jogo exportado: o `<GameCanvas>` é
> montado sem filhos nas duas cascas (`app/editor/Play.tsx` e `app/jogo/page.tsx`), e o
> `import ... from '@/app/state'` que os exemplos daqui usam **não existe para um projeto** — o
> seu script resolve `stealthy` e caminho relativo, e mais nada. Esta página descreve como a HUD
> é escrita *dentro deste repositório*, não como você a escreve no seu jogo.
>
> **O modelo está mudando**, para uma API que o seu script alcança, e esta página será reescrita
> quando ela existir. Até lá, não deixe o jogo depender de um botão em HTML — em especial um que
> chame `pause()`. Um botão pausa de fora do passo, e essa pausa nunca é recusada; mas, sem um botão
> para continuar, o jogador fica preso. Leia [Pausar](08-trocar-de-cena-e-sorteio.md#pausar).

## Elementos presos a uma entidade

Balão de fala, barra de vida sobre o inimigo, marcador de objetivo: tudo isso é HTML preso a uma
entidade.

```tsx
import { Anchored } from '@/app/state'

<Anchored to={jogo.player} offsetY={-16}>
  <div className="balao">Ei, você aí!</div>
</Anchored>
```

O centro embaixo do elemento fica sobre o ponto, que é o que se quer num balão. O `offsetY`
negativo sobe.

Por baixo, o `Anchored` escreve direto na posição do elemento a cada quadro, sem passar por
estado do React. Se ele passasse, o React re-renderizaria sessenta vezes por segundo e o jogo
engasgaria.

## Chamar o jogo a partir da interface

```tsx
import { useGameInstance } from '@/app/state'

const jogo = useGameInstance<MeuJogo>()

<button onClick={() => jogo.sound.play('moeda')}>Tocar</button>
```

Daqui dá para tocar um som, com `jogo.sound.play('moeda')`. `pause` e `resume` também existem,
mas **não ensinamos a pausa por botão**: o botão só existe na prévia do editor (veja o aviso
acima), e quem pausa sem ter por onde despausar deixa o jogador preso. Antes de usar, leia a seção
[Pausar](08-trocar-de-cena-e-sorteio.md#pausar) da página 08.

---

Anterior: [02 — Entidades](02-entidades.md) · Próximo:
[04 — Câmera](04-camera.md) · Índice: [../INDICE.md](../INDICE.md)
