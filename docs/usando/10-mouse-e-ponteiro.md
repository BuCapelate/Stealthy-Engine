# 10 — Mouse e ponteiro

O mouse entra no jogo de dois jeitos: os **botões** são ações como as teclas, e o **ponteiro** diz
onde ele está e o que a roda fez. Esta página mostra os dois, como clicar numa entidade, como
esconder a seta para desenhar a sua e o que acontece quando há um botão da HUD no caminho.

## Os botões no projeto.json

Os três botões têm código próprio, e entram no mapa de teclas como qualquer outro:

| Código | Botão |
|---|---|
| `MouseLeft` | esquerdo |
| `MouseMiddle` | do meio (a roda apertada) |
| `MouseRight` | direito |

```json
{
  "keys": {
    "clicar": ["MouseLeft"],
    "mirar": ["MouseRight"],
    "pular": ["Space", "MouseLeft"]
  }
}
```

Daí em diante é o `isHeld`, o `wasPressed` e o `wasReleased` de sempre, com o nome da ação:

```ts
import { Entity, box } from 'stealthy'

export default class Canhao extends Entity {
  hitbox = box(12, 12)

  update(): void {
    if (this.input.wasPressed('clicar')) console.log('clicou neste passo')
    if (this.input.isHeld('mirar')) console.log('segurando o direito')
    if (this.input.wasReleased('clicar')) console.log('soltou neste passo')
  }
}
```

- `wasPressed` vale só no passo do clique, e `wasReleased` só no da soltura.
- **Só solta quem foi apertado no jogo.** Apertar o botão do mouse fora do canvas e soltá-lo sobre
  ele não gera `wasReleased`. Arrastar para fora do canvas com o botão apertado continua valendo, e
  o botão solta mesmo lá fora.
- Se o `MouseRight` está em alguma ação, o menu de contexto do navegador não abre sobre o jogo.
- Perder o foco da janela, ou o navegador cancelar o gesto, solta os botões **sem** `wasReleased`.

## A posição

`this.input.pointer` guarda onde o ponteiro está:

| Campo | O que é |
|---|---|
| `x`, `y` | a posição **no mundo**: a da tela mais a câmera |
| `screenX`, `screenY` | a posição **na tela**, sem a câmera; serve para a HUD e para a mira |
| `onScreen` | o ponteiro está sobre o jogo? |

Tudo em pixels de mundo, não de tela: o jogo ampliado em 3x devolve a mesma posição que ampliado em
1x. Com a câmera andando, `x` e `y` acompanham sozinhos.

```ts
import { Entity, box } from 'stealthy'

export default class Mira extends Entity {
  hitbox = box(4, 4)

  update(): void {
    const { pointer } = this.input
    if (!pointer.onScreen) return
    this.x = pointer.x
    this.y = pointer.y
  }
}
```

`onScreen` fica falso quando o ponteiro sai do canvas, e começa falso até o mouse se mexer sobre o
jogo: antes disso a posição é `0, 0` e não quer dizer nada. Leia sempre `onScreen` antes de confiar
em `x` e `y`.

**A posição vale no começo do passo.** Ela é calculada com a câmera de quando o passo começa, depois
da troca de cena. No **primeiro passo de uma cena nova** isso quer dizer a câmera que a cena nova
acabou de pôr, e não a que estava desenhada no quadro anterior; se o seu carregador leva a câmera
para outro lugar, `x` e `y` desse passo já estão nele.

## A roda

`pointer.wheel` vale `-1` para cima, `1` para baixo e `0` parada, **neste passo**. No passo seguinte
volta a `0`. Girar a roda sobre o jogo não rola a página atrás dele.

```ts
import { Entity, box } from 'stealthy'

export default class Zoom extends Entity {
  hitbox = box(1, 1)
  nivel = 0

  update(): void {
    this.nivel += this.input.pointer.wheel
  }
}
```

Vários giros dentro de um passo somam, e só o sinal do total chega: a roda diz a direção, não a
quantidade.

## Clicar numa entidade

`isUnderPointer()` responde se o ponteiro está sobre a **hitbox** da entidade, caixa ou círculo.
Com o ponteiro fora do jogo ela é falsa. Junte com o `wasPressed` para um clique:

```ts
import { Entity, box } from 'stealthy'

export default class Botao extends Entity {
  hitbox = box(32, 16)

  update(): void {
    if (this.input.wasPressed('clicar') && this.isUnderPointer()) {
      console.log('clicaram em mim')
    }
  }
}
```

A borda da caixa conta à esquerda e em cima e não conta à direita e embaixo; no círculo, a borda
conta. Para testar um ponto contra outra entidade, a engine exporta `containsPoint(entidade, x, y)`.
Entidade sem hitbox útil não é clicável: dê a ela uma forma, mesmo que maior que o desenho.

## O cursor

Para desenhar a sua própria mira, esconda a seta do sistema com `this.game.cursorVisible`:

```ts
import { Entity, box } from 'stealthy'

export default class Mira extends Entity {
  hitbox = box(4, 4)

  onStart(): void {
    this.game.cursorVisible = false
  }

  update(): void {
    const { pointer } = this.input
    this.visible = pointer.onScreen
    this.x = pointer.x
    this.y = pointer.y
  }
}
```

- Vale **entre cenas**: trocar de cena não devolve a seta. Quem quer a seta de volta, liga
  (`cursorVisible = true`).
- **Volta sozinho quando o jogo para.** Ao desmontar o jogo, a seta reaparece, e o mesmo canvas pode
  receber outro jogo sem herdar a seta escondida.
- Esconder a seta não esconde a HUD: um botão da HUD continua com o cursor dele.

## A HUD no caminho

A HUD fica **por cima** do canvas, e o botão dela captura o mouse. Disso saem duas regras:

- **O clique num botão da HUD não chega ao jogo.** Não há `wasPressed('clicar')` por causa dele, e o
  `onClick` do botão é a única resposta. Então um menu em cima do jogo não dispara o tiro que está
  atrás dele.
- **Passar por cima de um botão desliga o `onScreen`.** Para o jogo, o ponteiro saiu do canvas. A
  mira some ao chegar no botão, e `isUnderPointer()` não acerta entidade escondida atrás dele.
  **Exceto arrastando com o botão apertado:** aí o jogo continua vendo o ponteiro, inclusive sobre
  um botão da HUD, porque o `onScreen` passa a sair só da posição.

Rótulos, painéis e imagens da HUD não capturam o mouse: o clique atravessa e chega ao jogo.

---

Anterior: [09 — Física e contato](09-fisica-e-contato.md) · Índice: [../INDICE.md](../INDICE.md)
