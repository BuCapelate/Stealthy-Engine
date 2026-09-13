# Pega-moedas

O jogo mínimo da Stealthy Engine. Serve para duas coisas: mostrar como se escreve um jogo e
provar que a API pública basta. Ele importa apenas de `@/engine`, nunca de dentro da engine.
Se alguém quebrar `engine/index.ts`, este exemplo para de compilar.

Rode `npm run dev` e abra [/exemplo](http://localhost:3000/exemplo).

## O que ele exercita

| Recurso | Onde |
|---|---|
| Entidade como classe | [Player.ts](Player.ts) |
| Entidade com `defineEntity` | [Coin.ts](Coin.ts) |
| Ganchos `update` e `onCollide` | ambos |
| Colisão de retângulo e de círculo | `Player` usa `box`, `Coin` usa `circle` |
| Mapa de tiles e parede | [map.ts](map.ts) |
| Sprite e animação | ambos |
| Som | `Player.collect` |
| HUD em HTML e elemento ancorado | [app/exemplo/page.tsx](../../app/exemplo/page.tsx) |

## Assets

São placeholders gerados por script, para o repositório não depender de arte externa:

```bash
node examples/pega-moedas/gerar-assets.mjs
```

Ele escreve `heroi.png`, `moeda.png` e `moeda.wav` em `public/exemplo/`. Trocar por arte de
verdade é só substituir os arquivos, mantendo o tamanho de quadro.
