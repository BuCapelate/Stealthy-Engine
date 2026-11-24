# Documentação da Stealthy Engine

Documentação em pt-BR para quem **usa** a engine, ou seja, faz jogos com ela. Faz parte do
produto: uma engine "fácil de aprender" sem documentação não é fácil de aprender.

Três trilhas. Cada uma ganha conteúdo na fase em que o assunto existe de fato. Não escrever doc
de recurso que ainda não roda.

## Fundamentos

Como jogos 2D funcionam. Não depende desta engine.

1. [O laço do jogo](fundamentos/01-o-laco-do-jogo.md)
2. [Passo fixo](fundamentos/02-passo-fixo.md)

## Usando a engine

Receitas com a API pública.

1. [Seu primeiro jogo](usando/01-primeiro-jogo.md)
2. [Entidades](usando/02-entidades.md)
3. [HUD em HTML](usando/03-hud-em-html.md)
4. [Câmera](usando/04-camera.md)
5. [Comportamento com TypeScript](usando/05-scripts.md)
6. [O editor, de ponta a ponta](usando/06-o-editor.md)
7. [Save: guardar o progresso](usando/07-save.md)
8. [Trocar de cena, encerrar e sortear](usando/08-trocar-de-cena-e-sorteio.md)
9. [Física e contato](usando/09-fisica-e-contato.md)
10. [Mouse e ponteiro](usando/10-mouse-e-ponteiro.md)

## Blocos

Montar scripts arrastando peças, e o TypeScript que elas geram.

1. [Montando com blocos](blocos/01-montando-com-blocos.md)

## Exemplo completo

O [Pega-moedas](../examples/pega-moedas/README.md) junta tudo que existe hoje: entidade como
classe e com `defineEntity`, colisão de retângulo e de círculo, mapa de tiles, sprite animado,
som, HUD e elemento ancorado. Rode `npm run dev` e abra `/exemplo`.

## Convenções desta pasta

Um arquivo por assunto, numerado, com link "Anterior · Próximo" no rodapé. Código em inglês,
texto em pt-BR.
