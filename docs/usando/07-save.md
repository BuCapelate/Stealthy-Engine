# Save: guardar o progresso

O save guarda o que precisa sobreviver a fechar o jogo: recorde, fase alcançada, se o tutorial já
foi visto. Ele é um conjunto de valores com nome, e cada entidade chega nele pela cena.

```ts
import { Entity } from 'stealthy'

export default class Placar extends Entity {
  recorde = 0

  update(): void {
    this.recorde = this.scene.save.get('recorde', 0)
  }

  onCollide(): void {
    this.scene.save.set('recorde', this.recorde + 1)
  }
}
```

## Ler e guardar

`save.set(nome, valor)` guarda. Vale número, texto ou `true`/`false`.

`save.get(nome, padrão)` lê. O segundo valor é o que volta quando ainda não há nada guardado com
esse nome, e também quando o que está guardado é de outro tipo: `get('recorde', 0)` sempre devolve
um número, mesmo que alguém tenha mexido no arquivo e posto um texto lá.

```ts
import { Entity } from 'stealthy'

export default class Menu extends Entity {
  update(): void {
    const fase = this.scene.save.get('fase', 1)
    const viuTutorial = this.scene.save.get('viuTutorial', false)

    if (!viuTutorial) this.scene.save.set('viuTutorial', true)
    if (fase > 3) this.scene.save.remove('fase')
  }
}
```

`save.has(nome)` diz se há algo guardado. `save.remove(nome)` apaga um valor, e `save.clear()` apaga
tudo, como num "novo jogo".

## Quando grava

Sozinho. Guardar só marca que algo mudou, e o jogo grava logo depois do quadro, uma vez só, por
mais valores que tenham mudado. Guardar dentro do `update` não escreve no disco a cada passo.

Mesmo assim, o save é para **progresso**: recorde, fase, opção escolhida. Cada quadro em que algo
muda custa preparar o save inteiro para gravar, então um valor que muda o tempo todo, como a
posição do herói ou um cronômetro, fica numa variável da entidade, e vai para o save só quando
importa, como ao terminar a fase.

Fechar a janela normalmente grava o que faltar.

## Onde fica

| Onde o jogo roda | Onde o save fica |
|---|---|
| Jogo em pasta, no Windows ou no Linux | `save.json`, ao lado do executável |
| Jogo instalado pelo instalador do Windows | Na pasta do usuário, no sistema |
| Jogo em pasta onde não dá para gravar | Na pasta do usuário, no sistema |
| Jogar, no editor | Só na memória: cada partida começa do zero |

Ao lado do executável, o progresso acompanha a pasta do jogo copiada para um pendrive. O jogo
instalado guarda na pasta do usuário porque desinstalar, ou atualizar, apaga a pasta onde ele
foi instalado, e o save iria junto.

Se nem o lado do executável nem a pasta do usuário aceitarem gravar, o jogo segue normalmente,
mas o progresso dura só aquela sessão.

Se o `save.json` estiver estragado, o jogo não quebra: ele é guardado à parte, como
`save.corrompido.json` (ou `save.corrompido-2.json`, e assim por diante), e o jogo começa do zero.
O save tem limite de 1 MB: um `save.json` maior que isso no disco conta como estragado e é posto de
lado do mesmo jeito, e o jogo recusa gravar um save maior.

Se o `save.json` existir mas não der para ler, porque outro programa o segurava, como um antivírus
ou o OneDrive, o jogo também começa do zero, e o arquivo fica onde está. Antes da primeira gravação
por cima dele, o jogo guarda uma cópia com o mesmo nome do save estragado, `save.corrompido.json`
(ou `save.corrompido-2.json`, e assim por diante). Essa cópia pode ser de um save que estava bom,
então não a apague sem conferir. Se nem a cópia der para fazer, o jogo não grava por cima e tenta
de novo na próxima gravação; até lá, o progresso fica só na memória.

## Em blocos

A categoria **Save** tem duas peças: **guardar no save … o valor …** e **valor do save …, se não
houver …**. Nos blocos, o save guarda números.
