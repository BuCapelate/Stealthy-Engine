# Dando comportamento com TypeScript

Uma entidade parada é cenário. Para ela fazer alguma coisa, escreva um arquivo em
`scripts/` e aponte a entidade para ele.

## O arquivo

Um script exporta **uma classe de entidade**, como `export default`:

```ts
import { Entity } from 'stealthy'

export default class Heroi extends Entity {
  speed = 80

  update(step: number): void {
    const dirX = this.input.axis('left', 'right')
    this.move(dirX * this.speed * step, 0)
  }
}
```

`stealthy` é a engine. Não instale nada e não procure o caminho do arquivo: esse nome já
existe, e é por ele que sai tudo o que a engine oferece.

## Ligando à entidade

No arquivo da cena, a entidade ganha o campo `script`, com o nome do arquivo:

```json
{
  "id": "heroi",
  "name": "Herói",
  "x": 328,
  "y": 24,
  "script": "Heroi.ts"
}
```

Uma entidade sem `script` continua existindo, aparecendo e colidindo. Ela só não faz nada
sozinha, o que é exatamente o que se quer de uma parede ou de uma placa.

## Quem manda em quê

O script diz o **comportamento** e os padrões. O arquivo da cena diz **onde** aquela cópia
está e o que ela tem de diferente das outras.

Quando os dois falam do mesmo campo, o arquivo vence:

```ts
export default class Moeda extends Entity {
  color = '#f2c94c' // vale para toda moeda que não disser outra coisa
}
```

```json
{
  "id": "moeda-rara",
  "name": "Moeda rara",
  "x": 120,
  "y": 64,
  "script": "Moeda.ts",
  "color": "#9b59b6"
}
```

Essa moeda nasce roxa. As outras nascem amarelas. E o que o arquivo **não** diz fica como o
script escolheu: apagar a cor no inspetor não apaga a decisão que está no código.

## Um arquivo pode usar o outro

```ts
import { Entity } from 'stealthy'

import Heroi from './Heroi'

export default class Moeda extends Entity {
  onCollide(other: Entity): void {
    if (other instanceof Heroi) this.destroy()
  }
}
```

Vale caminho relativo, com ou sem `.ts`. O que não vale é importar pacote de fora: um jogo
usa `stealthy` e os arquivos do próprio projeto, e nada mais.

**Dois arquivos podem se importar um ao outro**, como em qualquer projeto TypeScript: o herói
pode perguntar se encostou numa moeda, e a moeda, se encostou no herói.

A regra do círculo é esta: o outro arquivo só pode ser usado **dentro de um método**, que roda
com o jogo já de pé. Fora de método ele ainda não terminou de carregar. Herdar dele com `extends`,
guardar num campo `static` ou ler uma constante dele no topo do arquivo não funciona. No caso do
`extends`, o jogo diz qual é o círculo; o jeito é tirar o import de um dos lados.

## Quando dá errado

Erro de sintaxe aparece no console do editor **antes** de o jogo começar, com o arquivo e a
linha, em português. Erro que só acontece rodando também cai lá, dizendo **em que parte do jogo**
aconteceu — no passo, ao gravar o save — e a mensagem. Aí não espere a linha: o que roda é o
JavaScript gerado a partir do seu script, e o número que apareceria seria o dele, não o seu.

Se o jogo não começa, o console é o primeiro lugar para olhar.

## Rede

No jogo exportado, `fetch`, `XMLHttpRequest` e WebSocket para fora falham com um erro de política
de segurança no console, e o jogo só carrega arquivos da própria pasta. É assim porque o jogo pode
ir parar na máquina de outra pessoa. A prévia no aplicativo segue a regra para essas três; **no
navegador a prévia não bloqueia**, e um `fetch` que funciona ali falha depois de exportado. Veja
[Exportar](06-o-editor.md#exportar).

## O que "parar" desfaz

Parar o jogo desliga o laço, solta o teclado e cala o som. O que a engine não conhece continua
vivo: um `setInterval`, um `addEventListener` no `window` ou um som criado por fora ficam de
pé até a página recarregar.

Se o seu script criar algo assim, desfaça no `onDestroy` da entidade.

---

Anterior: [04 — Câmera](04-camera.md) · Próximo:
[06 — O editor, de ponta a ponta](06-o-editor.md) · Índice: [../INDICE.md](../INDICE.md)
