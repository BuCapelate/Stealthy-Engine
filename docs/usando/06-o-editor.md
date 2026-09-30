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
