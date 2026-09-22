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

- Começar um script novo em blocos pelo editor.
- Escolher o outro script de uma lista, no "quando encostar": por enquanto o nome é digitado.
- Andar na diagonal na mesma velocidade de andar reto. Com as peças de hoje, a diagonal sai mais
  rápida; em TypeScript isso se corrige, como faz o herói do exemplo.
