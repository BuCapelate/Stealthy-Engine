# O editor, de ponta a ponta

O editor abre uma pasta de projeto e mostra tudo o que ela tem. Nada é escondido: cada painel
mexe num arquivo que você pode abrir num editor de texto qualquer.

## Abrir

**Abrir projeto** pede a pasta. Ela precisa ter um `projeto.json` na raiz. A partir daí o editor
lê a cena inicial, os assets e os scripts.

Se algum arquivo estiver quebrado, o console diz **qual arquivo e onde**, em português, e o
projeto que estava aberto continua aberto.

## As duas abas

**Cena** mostra a fase parada, do jeito que está no arquivo. Clicar seleciona, arrastar move.
Nada se mexe sozinho: o que você vê é o desenho, não o jogo.

**Código** abre os arquivos de `scripts/`. É o editor do VS Code por baixo, então autocomplete,
erro de tipo e a documentação de cada símbolo da engine aparecem enquanto você escreve.

À direita, em qualquer aba: a lista da cena, o inspetor da entidade selecionada, os assets e o
console.

## Escrever e ver

**Jogar** roda o que está **na tela**, salvo ou não. Mude uma linha, aperte Jogar, veja o efeito.
É o laço curto que faz aprender.

A partida é um retrato de quando você mandou jogar: editar durante o jogo muda o arquivo, mas
não o que está rodando. Pare e jogue de novo para ver.

**Pausar** congela sem descartar a partida. **Parar** volta para a aba em que você estava.

## Salvar

O ponto amarelo na aba do arquivo, e o "não salvo" no cabeçalho, dizem o que ainda está só na
memória. **Salvar** grava a cena e os scripts alterados.

O editor só escreve o que ele sabe editar: qualquer campo que você tenha escrito à mão nos
arquivos e que o editor ainda não conheça passa intacto.

## Exportar

**Exportar** monta a pasta do jogo, pronta para ser empacotada. Ele só funciona **no aplicativo**:
no navegador o botão fica cinza, porque o navegador não tem como gravar uma pasta no seu disco.

O botão também fica cinza **com o jogo rodando** (a dica diz "Pare o jogo para exportar") e sem
projeto aberto. Enquanto a exportação corre, o **Jogar** fica cinza no lugar dele: a montagem
ocupa o processo principal do aplicativo, o mesmo que serve à prévia os arquivos do jogo, então
as duas coisas não cabem juntas. Pare a partida, exporte, e jogue de novo depois.

O que acontece ao clicar:

1. Se houver trabalho **não salvo**, o editor avisa antes, dizendo onde: a pasta exportada leva o
   que está **gravado em disco**, sem as mudanças que só estão na tela. Salve primeiro, ou
   confirme que quer exportar mesmo assim.
2. O editor **pede uma pasta** para onde exportar. Escolha uma pasta vazia, ou uma que sobrou de
   uma exportação anterior sua (essa é substituída). Pasta que já tem **coisa de outra coisa**
   dentro é **recusada**, e nada é apagado. O mesmo vale para a pasta do próprio projeto, ou
   uma que fique dentro dele.
3. O console diz o resultado. Se não saiu, ele diz o que fazer: por exemplo, se o site do jogo
   ainda não foi gerado, ele manda rodar o build antes de exportar. Cancelar o seletor também
   aparece lá, como "Exportação cancelada".

A pasta que sai tem **`site`** (a página do jogo) e **`dados`** (o seu projeto, já preparado). **Ela
não tem executável nem instalador.** Gerar o instalador é outro passo, que o botão não faz e que
ainda não existe.

A **primeira** exportação de um projeto grava no `projeto.json` a identidade permanente do jogo,
o `id`. Por isso o arquivo pode aparecer alterado, no controle de versão ou num editor de texto,
mesmo que você não tenha mexido nele. Esse `id` é o que separa o save deste jogo do de outro, e
ele não muda mais: veja [Save](07-save.md#onde-fica).

## Quando algo dá errado

O console é o primeiro lugar para olhar. Ele recebe:

- erro de formato ao abrir o projeto, com o caminho dentro do arquivo
- erro de compilação do script, com arquivo e linha
- erro em tempo de execução, dizendo em que parte do jogo aconteceu — sem linha, que ali seria a
  do código gerado
- aviso de imagem que não carregou

## O que ainda não dá para fazer

Criar projeto, criar cena, criar arquivo de script e desenhar o mapa de tiles. Por enquanto isso
se faz criando os arquivos na mão, no formato descrito em [Seu primeiro jogo](01-primeiro-jogo.md).

Gerar o executável e o instalador do jogo também não: o botão Exportar para na pasta com `site` e
`dados`, como diz a seção acima.

---

Anterior: [05 — Comportamento com TypeScript](05-scripts.md) · Próximo:
[07 — Save: guardar o progresso](07-save.md) · Índice: [../INDICE.md](../INDICE.md)
