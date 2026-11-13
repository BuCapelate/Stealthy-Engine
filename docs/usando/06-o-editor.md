# O editor, de ponta a ponta

O editor abre uma pasta de projeto e mostra tudo o que ela tem. Nada é escondido: cada painel
mexe num arquivo que você pode abrir num editor de texto qualquer.

## Onde ficam os comandos

No alto da janela há duas barras que oferecem **os mesmos comandos**: a barra de menu e, logo
abaixo do título, a barra de ferramentas. Escolha a que achar mais à mão; o botão cinza de uma é
cinza na outra, pelo mesmo motivo.

| Menu | Itens |
|---|---|
| **Arquivo** | Abrir projeto…, Salvar, Exportar jogo…, Fechar projeto |
| **Jogo** | Jogar (ou Parar), Pausar (ou Continuar) |
| **Exibir** | Cena, Código, Blocos, Limpar console |

A barra de ferramentas tem Abrir, Salvar, as três abas, Jogar, Pausar e Exportar. Fechar o
projeto e limpar o console ficam só no menu.

**Item cinza diz por quê.** Passe o mouse sobre ele: a dica explica o que falta, por exemplo
"Abra um projeto para salvar.", "Não há mudanças para salvar." ou "Só dá para pausar com o jogo
rodando. Aperte Jogar primeiro.". Enquanto o editor está lendo ou gravando, os itens que mexeriam
no projeto ficam cinza com "Espere o trabalho em andamento terminar.".

## Abrir

**Abrir projeto** pede a pasta. Ela precisa ter um `projeto.json` na raiz. A partir daí o editor
lê a cena inicial, os assets e os scripts.

Se algum arquivo estiver quebrado, o console diz **qual arquivo e onde**, em português, e o
projeto que estava aberto continua aberto.

**Fechar projeto** volta ao editor vazio. Com trabalho não salvo, ele pergunta antes.

## As três abas

**Cena** mostra a fase parada, do jeito que está no arquivo. Clicar seleciona, arrastar move.
Nada se mexe sozinho: o que você vê é o desenho, não o jogo.

**Código** abre os arquivos de `scripts/`. É o editor do VS Code por baixo, então autocomplete,
erro de tipo e a documentação de cada símbolo da engine aparecem enquanto você escreve.

**Blocos** monta o script aberto na aba Código arrastando peças, e escreve o TypeScript por
você. Veja [Montando com blocos](../blocos/01-montando-com-blocos.md).

À direita, em qualquer aba: a lista da cena, o inspetor da entidade selecionada, os assets e o
console.

Sem projeto aberto as abas ficam cinza ("Abra um projeto para ver este painel."), e **com o jogo
rodando também**: "Pare o jogo para trocar de painel.".

## Escrever e ver

**Jogar** roda o que está **na tela**, salvo ou não. Mude uma linha, aperte Jogar, veja o efeito.
É o laço curto que faz aprender.

A partida é um retrato de quando você mandou jogar: editar durante o jogo muda o arquivo, mas
não o que está rodando. Pare e jogue de novo para ver.

**Parar** volta para a aba em que você estava.

**Pausar** congela sem descartar a partida, e o mesmo botão passa a se chamar **Continuar**. O
rótulo não é um palpite sobre o último clique: ele lê a pausa de verdade do jogo. Se o jogo trocou
de cena (a cena nova começa andando) ou foi pausado por dentro, a barra acompanha, e o clique
seguinte faz o que o rótulo diz. Só dá para pausar com o jogo rodando.

Pausar de dentro do script tem uma armadilha: o script não roda com o jogo pausado, então ele
não consegue se despausar, e só o botão Continuar salva a partida. No jogo exportado esse botão
não existe. Os detalhes estão em [Pausar: leia o aviso antes de
usar](08-trocar-de-cena-e-sorteio.md#pausar-leia-o-aviso-antes-de-usar).

**Quando o jogo se encerra sozinho.** Se o script chama `quit()`, a prévia **para** e o console
registra "O jogo chamou quit(): a prévia parou." Não é defeito nem congelamento: o editor não tem
janela de jogo para fechar, então ele faz o que o `quit()` pede da forma que cabe aqui. Os botões
voltam a oferecer Jogar. Mais sobre o `quit()` em [Trocar de cena, encerrar e
sortear](08-trocar-de-cena-e-sorteio.md#encerrar-o-jogo).

Se o jogo pedir uma cena que não está no `projeto.json`, a prévia para e o console diz o nome
pedido e as cenas que existem.

## Salvar

O ponto amarelo na aba do arquivo, e o "não salvo" no cabeçalho, dizem o que ainda está só na
memória. **Salvar** grava a cena, os scripts e os arquivos de blocos alterados, e fica cinza
quando não há o que gravar.

**Fechar a janela do aplicativo ainda não avisa de trabalho não salvo.** No navegador, fechar a
aba com trabalho pendente abre uma pergunta; no aplicativo essa pergunta não existe, e o que
estava só na memória se perde calado. Salve antes de fechar.

O editor só escreve o que ele sabe editar: qualquer campo que você tenha escrito à mão nos
arquivos e que o editor ainda não conheça passa intacto.

## Exportar

**Exportar** monta a pasta do jogo e, se você pedir, gera também o jogo pronto para distribuir.
Ele só funciona **no aplicativo**:
no navegador o botão fica cinza, porque o navegador não tem como gravar uma pasta no seu disco.

O botão também fica cinza **com o jogo rodando** (a dica diz "Pare o jogo para exportar") e sem
projeto aberto. Enquanto a exportação corre, o **Jogar** e o **Exportar** ficam cinza: a montagem
ocupa o processo principal do aplicativo, o mesmo que serve à prévia os arquivos do jogo, então
as duas coisas não cabem juntas. Isso vale também durante o empacotamento do jogo pronto, que
demora. Pare a partida, exporte, e jogue de novo depois.

O que acontece ao clicar:

1. Se houver trabalho **não salvo**, o editor avisa antes, dizendo onde: a pasta exportada leva o
   que está **gravado em disco**, sem as mudanças que só estão na tela. Salve primeiro, ou
   confirme que quer exportar mesmo assim.
2. O editor **pergunta o formato**, e só depois pede a pasta:
   - **Só a pasta**: monta a pasta do jogo e termina na hora;
   - **Jogo pronto (Windows e Linux)**: monta a pasta e gera o jogo pronto, como descrito abaixo;
   - **Cancelar**: não faz nada.
3. O editor **pede uma pasta** para onde exportar. Escolha uma pasta vazia, ou uma que sobrou de
   uma exportação anterior sua (essa é substituída). Pasta que já tem **coisa de outra coisa**
   dentro é **recusada**, e nada é apagado. O mesmo vale para a pasta do próprio projeto, ou
   uma que fique dentro dele.
4. O console diz o resultado. Se não saiu, ele diz o que fazer: por exemplo, se o site do jogo
   ainda não foi gerado, ele manda rodar o build antes de exportar. Cancelar, na pergunta do
   formato ou no seletor de pasta, não exporta nada e aparece lá como "Exportação cancelada".

A pasta que você escolheu sai com **`site`** (a página do jogo) e **`dados`** (o seu projeto, já
preparado). Em **Só a pasta**, é só isso: sem executável nem instalador.

Em **Jogo pronto**, a engine gera, dentro da pasta escolhida, a pasta **`jogo-pronto/`** com três
saídas:

- o **instalador do Windows** (`.exe`);
- a **pasta do jogo para Windows**, que roda sem instalar;
- o **`.tar.gz` do Linux**.

Isso leva **cerca de 15 minutos** e **não precisa de internet**: tudo que o processo usa já vem
com a engine. O progresso aparece, linha a linha, no console do editor. Por levar o que gera os
jogos, a engine instalada ocupa **cerca de 360 MB a mais**.

A **primeira** exportação de um projeto grava no `projeto.json` a identidade permanente do jogo,
o `id`. Por isso o arquivo pode aparecer alterado, no controle de versão ou num editor de texto,
mesmo que você não tenha mexido nele. Esse `id` é o que separa o save deste jogo do de outro, e
ele não muda mais: veja [Save](07-save.md#onde-fica).

**No jogo exportado, `fetch` para fora falha.** Um `fetch` para um endereço de fora dá erro de
política de segurança no console. O mesmo vale para `XMLHttpRequest`, WebSocket e imagem, som,
script ou fonte vindos de fora: o jogo só carrega o que está na pasta dele. O motivo é que um jogo
exportado pode rodar na máquina de outra pessoa. Isso **não** quer dizer que a rede está toda
fechada: a política não cobre tudo, então não conte com ela como garantia de segurança.

Na prévia (**Jogar**) do aplicativo, `fetch`, `XMLHttpRequest` e WebSocket para fora também são
barrados. **No navegador, a prévia não bloqueia nada**: um `fetch` para fora funciona ali e falha
depois de exportado, então teste no aplicativo.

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


---

Anterior: [05 — Comportamento com TypeScript](05-scripts.md) · Próximo:
[07 — Save: guardar o progresso](07-save.md) · Índice: [../INDICE.md](../INDICE.md)
