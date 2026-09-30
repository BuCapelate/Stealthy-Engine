# Proposta de escopo — o jogo fala com uma API

- **Estado:** proposta, aguardando aprovação ou recusa do usuário. **Não é um plano.**
- **Pedida por:** o usuário, em 2026-09-29.
- **O que ela é:** o texto de escopo que entraria no `CLAUDE.md` e no `spec.md` **se** aprovada,
  mais o desenho da peça de blocos que o usuário propôs. O `CLAUDE.md` §9 diz que expandir escopo
  exige atualizar os dois **antes** de qualquer plano; é o que este documento prepara.
- **Não altera nada.** Nenhum arquivo do projeto muda por este documento.

---

## 1. O que entra

**Uma peça só: a engine sabe pedir dados a uma API pela rede.** Um cliente HTTP fino, tipado, com
tempo-limite, JSON de ida e volta, e o erro caindo no **mesmo `onError`** que o `PL-4-07` criou —
para falha de rede aparecer no console do editor e na tela de quem joga, em vez de sumir.

**O que isso viabiliza sem mais nada:** placar, perfil de jogador, save na nuvem, desafio por
turno, conteúdo baixado, telemetria. É a maior parte do que as pessoas chamam de "jogo online".

**O que isso não viabiliza, e não deve fingir que viabiliza:** tempo real entre jogadores.

## 2. O que continua fora, e por quê

**Multiplayer em tempo real continua no §9.** Não é mais um módulo: é autoridade — quem decide a
verdade quando dois jogadores discordam —, sincronização de estado, compensação de latência,
reconexão e trapaça. O passo fixo da engine seria uma boa base para lockstep, e essa é a metade
fácil; a outra engole o projeto e quebra a promessa de ser mais simples que o Godot.

**A engine não tem sistema de usuários próprio, e não guarda segredo.** O jogo exportado sai como
arquivos simples: o `jogo.json` leva os scripts compilados em texto. **Chave de API escrita num
script é legível por quem tem o jogo.** Então:

- **Vale:** o jogo falar com um servidor que **o autor** controla, e o segredo mora lá.
- **Não vale:** a engine oferecer contas, senha ou token guardado no jogo.

Prometer a segunda seria mentir, e a mentira só apareceria no dia em que alguém vazasse a chave de
um jogo publicado. Se um jogo precisa de conta, quem faz a conta é o backend do autor.

**Save remoto fica fora desta proposta.** O save local acabou de ser endurecido em três planos —
identidade por `id`, migração, marca. Save na nuvem é uma segunda história de conflito, mescla e
"qual versão vale", e merece decisão própria. Com o cliente HTTP, quem quiser já consegue subir o
save por conta; o que não entra é a engine prometer sincronizar.

## 3. O que a proposta cobra, e não dá para adiar

**A pendência da CSP, aberta desde 2026-09-13, inverte de sinal.** Ela está no `spec.md` §8 como
"limitar com política de segurança de conteúdo a rede que o jogo exportado alcança". Hoje dá para
adiar porque nenhum jogo usa rede. No dia em que a engine convidar a usar, ela vira requisito:

> **O `projeto.json` declara os domínios que o jogo alcança, e a casca recusa o resto.**

Sem lista, o jogo não fala com ninguém. Com lista, fala só com quem está nela. Isso fecha a
pendência **no mesmo movimento** em que abre a capacidade, em vez de deixar as duas apodrecendo
juntas — e dá ao autor uma resposta clara quando alguém perguntar o que o jogo dele acessa.

**Nada disso destrava capacidade nova.** Hoje um script já pode chamar `fetch` e funciona: a casca
nega permissão de **dispositivo** (`game-main.cjs:250`), não rede. O que a proposta muda é passar
de "dá para fazer por fora, sem rede de proteção" para "a engine oferece, com contrato" — e, de
quebra, **fecha** o que hoje está aberto.

## 4. A peça de blocos, desenvolvida

O usuário propôs: uma peça de API que abre uma aba de TypeScript onde se gerencia os dados que
passam por ela e onde eles ficam. A ideia é boa, e o desenho abaixo é o que a torna compatível com
o que já existe.

### 4.1 O problema que ela esbarra

A posse de um script é **binária** hoje (`blocks/ownership.ts`): ou o `.ts` é exatamente o que as
peças geram, ou alguém editou à mão e as peças **param de escrever**. A regra existe para impedir
dois lugares descrevendo o mesmo arquivo. Uma ilha de TypeScript dentro de um script de blocos
quebraria isso na primeira edição.

### 4.2 A saída: a ilha é outro arquivo

**O código escrito à mão não mora no script gerado. Mora num módulo próprio, ao lado.**

- A peça no quadro diz apenas: *pedir «placar» e guardar em …*
- A aba de TypeScript que ela abre edita **`scripts/apis/placar.ts`**, um arquivo separado, sempre
  de posse da mão, que exporta uma função tipada.
- O `.ts` gerado pelas peças continua **100% gerado**, e a posse dele continua `blocks`.

**Nenhum arquivo passa a ter dois donos, e a regra sobrevive intacta.** É por isso que este desenho
é melhor que colar TypeScript dentro do script de blocos: ele não pede exceção a nada.

### 4.3 O que o autor escreve na aba, e o que ele não precisa escrever

Na aba ele descreve **o contrato**: para onde vai, o que sai daqui, o que volta de lá, e como o
que volta vira dado do jogo. O que ele **não** escreve é o laço, o tempo-limite, o tratamento de
erro nem a ligação com o `onError` — isso é da engine, e é o que justifica a peça existir.

### 4.4 "Onde os dados ficam", que foi a parte mais afiada do pedido

A peça tem um destino declarado, e ele é escolhido no próprio bloco:

- **no save** — `guardar em save «recorde»`
- **numa entidade** — `guardar em «Placar».texto`
- **em lugar nenhum** — só disparar, para telemetria

Declarar o destino no bloco é o que torna a peça legível para quem monta: olhando o quadro, dá
para ver **de onde o dado veio e onde ele parou**, sem abrir a aba de código.

### 4.5 A assincronia, que é a armadilha de verdade

O laço é de passo fixo; uma chamada de rede leva centenas de milissegundos. A peça **não pode**
esperar a resposta dentro do `update`, senão o jogo trava.

O desenho que cabe: **pedir agora, reagir depois.**

- `pedir «placar»` dispara e devolve o controle no mesmo quadro.
- `quando «placar» chegar` é uma peça separada, que roda quando a resposta chega.
- `quando «placar» falhar` idem, e sem ela a falha vai para o `onError`, que já mostra ao jogador.

Quem monta nunca vê `await`, e mesmo assim não escreve nada que trave o jogo. **É esse par de
peças que faz a ideia funcionar para quem está aprendendo** — a aba de TypeScript sozinha não
resolveria, porque o problema não é digitar, é esperar.

### 4.6 O que fica dito, e não escondido

- **Segredo continua sem lugar.** A aba de TypeScript vai para dentro do jogo exportado como
  qualquer script. A própria aba deve dizer isso, por escrito, na primeira vez que abrir.
- **O domínio tem de estar na lista do `projeto.json`**, senão a chamada é recusada — e a mensagem
  de recusa precisa dizer exatamente isso, em vez de "falha de rede".

## 5. O texto que entraria nos dois arquivos

**`CLAUDE.md` §9**, tirando da lista de fora e deixando o que continua fora:

> ~~multiplayer online~~ → **multiplayer em tempo real** · contas e autenticação dentro da engine ·
> sincronização de save na nuvem

**`CLAUDE.md` §2**, uma linha na pilha:

> **Rede (Fase 5):** o jogo pede dados a uma API por um cliente HTTP da própria engine. Os
> domínios que ele alcança são declarados no `projeto.json`, e a casca recusa o resto. A engine
> não guarda segredo nem oferece contas: quem precisa disso põe um servidor próprio atrás.

**`spec.md` §8** perde a pendência da CSP, que passa a ser decidida por esta proposta, e o §7 ganha
a regra da lista de domínios.

## 6. Ordem, que é onde eu tenho ressalva

**A Fase 4 não fechou.** O `PL-4-07` está em auditoria, o `PL-4-05` e o `PL-4-06` estão na fila, e
o botão Exportar da Rodada 3 não existe. Abrir capacidade nova antes de o jogo sair da engine e
rodar sozinho é trocar profundidade por largura no pior momento.

**Recomendo aprovar o escopo agora e executar depois da Fase 4.** Aprovar é de graça e orienta as
decisões que vierem no meio — inclusive a da CSP, que hoje está parada esperando justamente isto.

E uma ordem dentro da própria proposta, se ela for aprovada: **o cliente HTTP primeiro, a peça de
blocos depois**. A peça depende do cliente existir, e o modo TypeScript é onde a capacidade se
prova antes de virar peça para quem está aprendendo.
