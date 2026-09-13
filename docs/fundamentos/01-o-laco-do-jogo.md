# 01 — O laço do jogo

Uma página web comum fica parada esperando você clicar. Um jogo é o contrário: ele precisa
recalcular tudo dezenas de vezes por segundo, mesmo que você não faça nada. Essa repetição é o
**laço do jogo**.

## O que acontece em cada volta

Toda volta do laço faz três coisas, sempre nesta ordem:

1. **Ler a entrada.** Quais teclas estão pressionadas agora.
2. **Atualizar o mundo.** Mover, colidir, decidir quem morreu.
3. **Desenhar.** Apagar a tela e repintar tudo do zero.

O canvas não guarda nada entre um quadro e outro. Não existe "mover o quadrado": existe apagar a
tela e desenhar o quadrado um pouco mais para a direita. A ilusão de movimento é isso.

## Quem chama o laço

O navegador oferece `requestAnimationFrame`, que diz "me avise quando for hora de desenhar o
próximo quadro". Ele é sincronizado com o monitor, então costuma disparar 60 vezes por segundo
numa tela comum, e 120 numa tela rápida.

Duas consequências que pegam todo mundo:

- **A taxa varia entre máquinas.** É por isso que existe o passo fixo, assunto da próxima página.
- **O navegador pausa o laço quando a aba perde o foco.** Ao voltar, o tempo decorrido é enorme.
  Sem cuidado, o personagem se teletransporta. A engine corta esse tempo num teto para isso não
  acontecer.

## Na Stealthy Engine

Você não escreve o laço. A engine tem uma classe que é dona do tempo e chama, a cada volta, o
`update` de cada entidade e depois o desenho. Você escreve só o `update`:

```ts
update(step: number) {
  this.move(this.speed * step, 0)
}
```

O `step` é quanto tempo passou, em segundos. Ele é o assunto da página seguinte, e é a diferença
entre um jogo que se comporta igual em toda máquina e um que não.

## Por que não usar `setInterval`

`setInterval(desenhar, 16)` parece resolver e não resolve. Ele não é sincronizado com o monitor,
então o desenho cai no meio da atualização da tela e o movimento treme. E ele continua rodando
com a aba escondida, gastando bateria à toa. `requestAnimationFrame` resolve os dois.

---

Próximo: [02 — Passo fixo](02-passo-fixo.md) · Índice: [../INDICE.md](../INDICE.md)
