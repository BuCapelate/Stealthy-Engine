# Montando com blocos

A aba **Blocos** monta um script arrastando peças, como no Scratch. O que você monta vira um
arquivo TypeScript de verdade — o mesmo que você escreveria à mão — e é esse arquivo que roda.

A aba mostra o script que está aberto na aba **Código**: para trocar de script, escolha lá.

## Mão única

Os blocos escrevem o código, e o código não volta para os blocos. Cada peça que você mexe
reescreve o `.ts` do script na hora; abra a aba **Código** para ver o que saiu.

Se você editar esse `.ts` à mão, os blocos param de escrever nele. Nada é apagado: as peças ficam
onde estão, e a aba avisa. O botão **Voltar a usar os blocos** faz as peças reescreverem o código
de novo, e só depois de você confirmar, porque a edição à mão se perde.

## Onde as peças ficam

Um script montado em blocos tem um arquivo ao lado dele:

```
scripts/
  Moeda.ts            o código, que é o que roda
  Moeda.blocos.json   as peças, com a posição de cada uma
```

O projeto de exemplo mostra os dois jeitos no mesmo jogo: o herói é escrito em TypeScript, e a
moeda é montada em blocos.

## As peças

| Peça | O que faz |
|---|---|
| quando atualizar | Roda a cada passo do jogo. |
| quando encostar em … | Roda ao encostar em outra entidade, pelo nome do script dela. Sem nome, vale para qualquer uma. |
| mover x … y … | Move respeitando as paredes. Os valores são velocidade, em pixels por segundo. |
| teclado … / … × … | Quanto o teclado pede num eixo, vezes a velocidade. As teclas vêm do `projeto.json`. |
| destruir | Tira a entidade do jogo. |
| variável … começa em … | Cria um número que a entidade guarda entre um passo e outro. |
| guardar … em … | Troca o valor de uma variável. |
| somar … em … | Soma ao valor de uma variável. Um número negativo tira. |
| valor de … | O número que a variável guarda agora. |
| tocar som … | Toca um som de `assets/`, pelo nome do arquivo sem a extensão. |
| guardar no save … o valor … | Guarda um número que continua lá quando o jogo for aberto de novo. |
| valor do save …, se não houver … | O número guardado no save. Enquanto não houver nada, vale o outro. |
| se … então … | Só faz o que está dentro quando a condição é verdadeira. |
| se … então … senão … | Faz o primeiro grupo quando a condição é verdadeira, e o segundo quando não é. |
| … = … (e ≠, <, ≤, >, ≥) | Compara dois números e responde sim ou não. |
| … e … / … ou … | Junta duas condições. Com "e" as duas precisam valer; com "ou", basta uma. |
| não … | Vira a condição do avesso. |
| verdadeiro / falso | Uma condição que vale sempre o que você escolheu. |
| … + … (e -, ×, ÷) | Faz a conta de dois números. Encaixa em qualquer lugar que pede um número. |

As seis primeiras peças novas moram na categoria **Lógica** da caixa de ferramentas, e a conta, na
categoria **Contas**, junto do número solto.

## Decidir e calcular

Até aqui um script só fazia a mesma coisa a cada passo. Com **Lógica** ele passa a escolher, e com
**Contas** a calcular. É o que faltava para os blocos expressarem uma regra.

### Condição: o buraco do "se"

O "se" tem um buraco em forma de pergunta de sim ou não, e só aceita peças que respondem isso:
comparação, "e"/"ou", "não" e "verdadeiro/falso". Número não encaixa ali, e condição não encaixa
onde se pede número.

```
quando atualizar
  se  tempo ≥ 60  então
        destruir
      senão
        somar 1 em tempo
```

gera

```ts
update(): void {
  if (this.tempo >= 60) {
    this.destroy()
  } else {
    this.tempo += 1
  }
}
```

O que o gerador faz para o código sair como alguém o escreveria:

- Um "se" dentro do "senão" vira `else if`, e não um `else` com outro bloco dentro.
- Um ramo vazio não gera bloco vazio. "Se" sem nada dentro e sem senão desaparece do código; com
  só o senão preenchido, a condição sai invertida: `if (!pronto) { … }`.

### Comparar, juntar e negar

A lista da comparação mostra o símbolo da matemática, e o código leva o do TypeScript:

| Peça | Código |
|---|---|
| `=` | `===` |
| `≠` | `!==` |
| `<`, `>` | `<`, `>` |
| `≤`, `≥` | `<=`, `>=` |
| `e` | `&&` |
| `ou` | `\|\|` |
| `não` | `!` |
| `verdadeiro`, `falso` | `true`, `false` |

```
se  (vida > 0)  e  não (tempo ≥ 60)  então …
```

gera `if (this.vida > 0 && !(this.tempo >= 60)) {`.

O parêntese só aparece onde ele muda o sentido, e nunca por precaução. No TypeScript o "e" pesa
mais que o "ou", como a multiplicação mais que a soma: um "ou" com um "e" dentro sai
`a || b && c`, e um "e" com um "ou" dentro ganha o parêntese, `(a || b) && c`. Confira na aba **Código** quando a
condição tiver mais de duas partes.

### Contas

A conta tem quatro operações: `+`, `-`, `×` e `÷`, que geram `+`, `-`, `*` e `/`. Ela devolve um
número, então encaixa em "mover", "guardar … em …", "somar … em …", "guardar no save" e dentro de
uma comparação, e também dentro de outra conta.

| Peças | Código |
|---|---|
| `vida + 10 × 2` | `this.vida + 10 * 2` |
| `(vida + 10) × 2` | `(this.vida + 10) * 2` |
| `vida ÷ 2` em "mover x" | `this.move(this.vida / 2 * step, 0)` |
| `vida + 10` em "mover x" | `this.move((this.vida + 10) * step, 0)` |

Aqui também o parêntese vem da precedência do TypeScript: `10 × 2` dentro de uma soma sai sem
parêntese, e a soma dentro de uma multiplicação ganha. A divisão é a de números reais, a mesma do
TypeScript: 7 ÷ 2 dá 3,5.

### Dividir por zero

Uma peça **"conta" que divide por um 0 escrito nela** é recusada na montagem. O script não gera
código, o `.ts` fica como estava, e a aba mostra a frase:

> Moeda: uma peça "conta" está dividindo por 0; troque o divisor por um número diferente de zero.

(com o nome do seu script no começo). Isso vale em qualquer profundidade: dentro de outra conta,
de uma comparação ou de um "se".

O limite é honesto: só o **0 escrito na peça** é visto antes de rodar. Se o divisor é uma
variável, o teclado ou um valor do save, ninguém sabe o número até o jogo rodar, e a montagem
passa. Se esse valor for 0 na hora, a conta dá um resultado sem sentido (`Infinity`, ou `NaN` se for 0 ÷ 0) e nada reclama.
Quando a divisão pode chegar a zero, proteja-a com um "se" que confira o divisor antes.

## Quando algo falta

Peça com buraco vazio não gera código. A aba mostra o que falta, e o `.ts` continua como estava
na última montagem completa. Peça solta na área de trabalho, fora de um "quando", não faz nada —
como no Scratch.

Pode deixar a montagem pela metade e ir olhar o código: ao voltar, os blocos continuam
escrevendo. Mas se você **reabrir o projeto** com as peças incompletas, os blocos não escrevem
até você confirmar: com a montagem pela metade não dá para saber se o código foi editado à mão
enquanto o editor estava fechado, e na dúvida o arquivo fica protegido.

Peça desativada, pelo menu do botão direito, fica cinza e não gera código.

## O que ainda não dá

- **A família do jogo inteira.** Não há peça para trocar de cena, recomeçar a cena, encerrar o
  jogo nem pausar, e também não há peça de sorteio. Isso só existe em TypeScript: veja [Trocar de
  cena, encerrar e sortear](../usando/08-trocar-de-cena-e-sorteio.md). Um jogo de mais de uma
  cena, em blocos, ainda não fecha.
- Começar um script novo em blocos pelo editor.
- Escolher o outro script de uma lista, no "quando encostar": por enquanto o nome é digitado.
- Andar na diagonal na mesma velocidade de andar reto. Com as peças de hoje, a diagonal sai mais
  rápida; em TypeScript isso se corrige, como faz o herói do exemplo.

O que **mudou** em relação a antes: condicional, comparação e conta agora existem, então os blocos
já expressam uma regra de jogo. O que falta é o resto da engine ao alcance das peças, e este
documento não promete quando chega.
