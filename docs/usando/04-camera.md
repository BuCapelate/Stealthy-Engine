# 04 — Câmera

Enquanto o mapa cabe numa tela, a câmera não faz falta. Quando ele fica maior, ela é o que decide
qual pedaço do mundo aparece.

## Seguir o personagem

```ts
game.camera.follow(this.player)
```

Uma linha. A partir daí a câmera centraliza no personagem a cada passo, e **trava sozinha nas
bordas do mapa**: em vez de mostrar o vazio de fora, ela para e o personagem sai do centro.

Os limites saem do `TileMap` que estiver na cena, sem você calcular nada. Para prender a câmera
num retângulo diferente:

```ts
game.camera.bounds = { x: 0, y: 0, width: 640, height: 480 }
```

O limite escrito na mão ganha do limite do mapa.

## Soltar a câmera

```ts
game.camera.follow(null)
game.camera.x = 100
game.camera.y = 40
```

Serve para uma cena de abertura, um plano fixo, ou uma câmera que você move por conta própria.
`centerOn(x, y)` posiciona na hora, sem esperar o próximo passo, e é o que se usa ao montar o
jogo para a primeira tela já sair no lugar certo.

## O que ela não faz

Nada de suavização e nada de zoom, e isso é decisão, não falta de tempo. Zoom fracionário borra
arte em pixel, e suavização feita errado treme, porque precisa respeitar o passo fixo. Se um dia
entrarem, entram com o cuidado que esses dois problemas pedem.

## Pixel inteiro

A posição da câmera é arredondada a cada passo. Meio pixel de câmera borra a imagem inteira, e é
o tipo de defeito que dá trabalho para descobrir depois. A única exceção é `bounds` com valor
fracionário: aí o limite manda, porque mostrar o vazio da borda é pior que meio pixel.

## O HUD acompanha sozinho

`this.game.hud.anchor` já desconta a câmera. O balão que você prendeu a um personagem continua
sobre a cabeça dele quando o mundo rola, e o código da HUD não muda em nada entre um jogo de uma
tela e um de mapa grande. Veja [a página 03](03-hud-em-html.md#elementos-presos-a-uma-entidade).

---

Anterior: [03 — HUD em HTML](03-hud-em-html.md) · Próximo:
[05 — Comportamento com TypeScript](05-scripts.md) · Índice: [../INDICE.md](../INDICE.md)
