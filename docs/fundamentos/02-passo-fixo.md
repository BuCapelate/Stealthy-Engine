# 02 — Passo fixo

O monitor de quem joga não é o seu. Se o jogo avançar "um pouquinho por quadro", ele fica duas
vezes mais rápido numa tela de 120 Hz do que numa de 60 Hz. O passo fixo existe para isso não
acontecer.

## O erro que a gente comete primeiro

```ts
// errado
this.x += 2
```

Isso é "dois pixels por quadro". Em 60 Hz dá 120 pixels por segundo; em 120 Hz dá 240. O mesmo
jogo, duas velocidades.

```ts
// certo
this.x += this.speed * step
```

Agora `speed` é em pixels **por segundo**, e `step` é quanto tempo passou. A conta se ajusta
sozinha a qualquer monitor.

## Mas variar o passo também dá problema

Se `step` for exatamente o tempo do último quadro, ele muda a cada volta: 16 ms, depois 21, depois
14. Colisão e física ficam ligeiramente diferentes a cada execução, e o jogo deixa de ser
previsível. Gravar uma sequência de comandos e reproduzi-la dá outro resultado.

A saída é separar as duas coisas:

- **Desenhar** acontece quando o monitor pedir, na taxa que ele quiser.
- **Atualizar** acontece sempre em passos do mesmo tamanho, um sessenta avos de segundo.

## Como isso funciona na prática

A engine guarda o tempo que passou num acumulador. A cada quadro ela pergunta: o tempo acumulado
já paga um passo inteiro? Se pagar dois, ela roda dois. Se não pagar nenhum, ela não roda nenhum
e guarda o troco para o quadro seguinte.

```
quadro de 16.7ms  →  1 passo,  sobra 0
quadro de  8.0ms  →  0 passos, sobra 8.0ms
quadro de 25.0ms  →  1 passo,  sobra 8.3ms
quadro de 50.0ms  →  3 passos, sobra 0
```

Numa tela de 120 Hz, metade dos quadros roda zero passo e a outra metade roda um. O jogo avança
no mesmo ritmo, e desenha o dobro de vezes.

## O teto do quadro

Voltar de um alt-tab pode entregar um "quadro" de trinta segundos. Sem teto, a engine rodaria mil
e oitocentos passos de uma vez e o personagem atravessaria o mapa. Por isso o tempo decorrido é
cortado num máximo antes de virar passos.

## Como saber se está certo

Rode a mesma sequência de comandos duas vezes e compare o estado final. Com passo fixo, os dois
resultados são idênticos. O teste quebra no dia em que alguém usar um número aleatório sem
semente, ou fizer a lógica depender do tempo real do quadro. Que é exatamente quando você quer
descobrir.

---

Anterior: [01 — O laço do jogo](01-o-laco-do-jogo.md) · Índice: [../INDICE.md](../INDICE.md)
