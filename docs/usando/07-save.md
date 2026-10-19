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
tudo, como num "novo jogo" — inclusive a [chave que a engine guarda
sozinha](#uma-chave-que-não-é-sua-stealthyrandom).

## Quando grava

Sozinho. Guardar só marca que algo mudou, e o jogo grava logo depois do quadro, uma vez só, por
mais valores que tenham mudado. Guardar dentro do `update` não escreve no disco a cada passo.

Mesmo assim, o save é para **progresso**: recorde, fase, opção escolhida. Cada quadro em que algo
muda custa preparar o save inteiro para gravar, então um valor que muda o tempo todo, como a
posição do herói ou um cronômetro, fica numa variável da entidade, e vai para o save só quando
importa, como ao terminar a fase.

Fechar a janela normalmente grava o que faltar.

Entre marcar e gravar passa meio segundo: é a espera que junta várias chamadas de `set`
seguidas numa escrita só no disco, em vez de uma a cada quadro. Fechar o jogo antes desse meio
segundo passar não perde nada, porque fechar também dispara a gravação do que ainda estava
esperando.

## Uma chave que não é sua: `stealthy.random`

Quem abrir o `save.json` de um jogo que sorteia vai achar uma chave que não escreveu:

```json
{ "recorde": 12, "stealthy.random": 2847561903 }
```

É a engine. `stealthy.random` guarda a posição do sorteio do jogo (`game.random`, explicado em
[Trocar de cena, encerrar e sortear](08-trocar-de-cena-e-sorteio.md#sorteio-reprodutível)), para o
jogo seguir a mesma sequência ao abrir de novo, em vez de sortear tudo do começo. Ela é gravada
quando o jogo troca de cena, em `quit()` e quando a partida para.

O que saber sobre ela:

- **Não mexa nela, e não use esse nome para guardar coisa sua.** O prefixo `stealthy.` é da
  engine. Apagar ou trocar o número muda a sequência dos sorteios do jogo; o resto do progresso
  não é afetado.
- **Ela só aparece em jogo que sorteia de verdade.** Se nada foi sorteado desde que o jogo abriu,
  a engine não toca no save por causa dela, e um jogo que nunca usa save nem sorteio não cria
  arquivo nenhum.
- **O estado guardado manda mais que a semente.** O jogo abre com a semente dele, mas se o save
  já tem `stealthy.random`, a sequência continua dali. Sem a chave, o sorteio começa da semente.
- **`save.clear()` leva a chave junto, e a engine não a ressuscita.** Num "novo jogo" que apaga
  tudo, a primeira gravação seguinte não devolve o estado antigo; quando o jogo abrir de novo
  sem a chave, o sorteio recomeça da semente, como numa partida nova.

## Onde fica

| Onde o jogo roda | Onde o save fica |
|---|---|
| Jogo em pasta, no Windows ou no Linux | `save.json`, ao lado do executável |
| Jogo instalado pelo instalador do Windows | Na pasta do usuário, no sistema, própria deste jogo |
| Jogo em pasta onde não dá para gravar | Na pasta do usuário, no sistema, própria deste jogo; o que este jogo já tinha gravado ao lado do executável continua sendo lido |
| Jogar, no editor | Só na memória: cada partida começa do zero |

A pasta é própria do jogo enquanto ele tem identidade utilizável; sem ela, é a pasta que todos os
jogos Stealthy dividem, como diz o terceiro caso mais abaixo.

Ao lado do executável, o progresso acompanha a pasta do jogo copiada para um pendrive. O jogo
instalado guarda na pasta do usuário porque desinstalar, ou atualizar, apaga a pasta onde ele
foi instalado, e o save iria junto.

**Um jogo nunca herda o save de outro jogo: sem save na pasta dele, ele começa do zero.** A única
vez em que ele olha fora da pasta dele é para achar o save **dele mesmo**, aquele que ele próprio
gravou ao lado do executável: quando a gravação teve de cair para a pasta do usuário e essa pasta
ainda não tem save, vale o `save.json` que está ao lado do executável. É o caso do pendrive que
ficou travado — o jogo continua achando o progresso que deixou ali de quando dava para gravar. É
reserva do próprio save, nunca herança de outro jogo. Jogo em pasta que grava normalmente não
precisa dessa reserva: a única pasta dele é a que ele já leu.

Dois jogos param no mesmo `save.json` por outro caminho, que também não é herança: quando a pasta
é a mesma para os dois — porque têm o mesmo `id`, ou porque nenhum dos dois conseguiu pasta só
dele e os dois caem na dividida. São os três casos logo abaixo, e todos têm saída.

Cada jogo instalado tem a própria pasta na pasta do usuário: dois jogos com `id` diferente não
dividem mais o mesmo save. Qual pasta é a dele não sai do nome do jogo, e sim do `id` do
`projeto.json`, a identidade que a primeira exportação grava lá e que não muda depois. Na prática:
**renomear o jogo e [exportar de novo](06-o-editor.md#exportar) continua achando o mesmo
progresso** de quem já jogava — o nome novo aparece na tela, e é só isso que muda.

O que separa um jogo do outro é o `id`, e não o nome. Dois projetos ficam com saves separados
quando têm `id` diferente, e há mais de um jeito de dois jogos acabarem no mesmo lugar. Os que
se conhecem hoje:

- **Projeto que ainda não foi exportado não tem `id`.** O primeiro é semeado a partir do nome do
  jogo, então dois projetos diferentes chamados "Pega Moedas", nenhum dos dois exportado ainda,
  recebem o mesmo `id`, a mesma pasta de save e o mesmo progresso. Dê nomes diferentes aos dois
  antes de exportar.
- **Copiar a pasta de um projeto leva o `id` junto.** Duplicar um projeto que já existe — o de
  exemplo, ou um jogo seu — para começar outro copia a identidade dele, e os dois passam a gravar
  no mesmo lugar assim que forem exportados. Antes da primeira exportação da cópia, **apague a
  linha do `id` no `projeto.json`**, que a exportação semeia um novo; e, como esse novo sai do
  nome, troque o nome do jogo também.
- **Jogo que não consegue pasta só dele grava na pasta dividida**, junto com o save de todos os
  outros na mesma situação. Acontece por dois motivos diferentes, e **a saída não é a mesma**:
  - **Sem identidade utilizável** — exportado antes de a identidade existir, pacote incompleto ou
    mexido à mão. A saída é **exportar de novo**, com a versão atual da engine.
  - **Com identidade, mas o sistema recusou criar a pasta.** Aqui o jogo tem `id`, e exportar de
    novo **não resolve**: a pasta é recusada outra vez, pelo mesmo motivo. É permissão na máquina
    de quem joga, e o console do jogo diz qual — a mensagem traz o código do erro.

Fora dos dois primeiros casos acima, o `id` está no `projeto.json` para ser lido, não trocado:
mexer nele à mão manda o jogo para outra pasta, e o progresso de quem já joga fica atrás.

Enquanto o jogo tiver a pasta do sistema só dele, abrir o mesmo jogo uma segunda vez, com a
primeira cópia ainda de pé, não abre outra janela: a janela que já está aberta vem para a frente.
A trava que faz isso mora nessa pasta, e é por isso que ela vale para esse jogo e só para ele.
Um jogo que não conseguiu essa pasta — o terceiro caso acima — fica fora dessa garantia; ao
abrir, ele mesmo escreve no console o motivo e o que isso muda.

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

---

Anterior: [06 — O editor, de ponta a ponta](06-o-editor.md) · Próximo:
[08 — Trocar de cena, encerrar e sortear](08-trocar-de-cena-e-sorteio.md) · Índice:
[../INDICE.md](../INDICE.md)
