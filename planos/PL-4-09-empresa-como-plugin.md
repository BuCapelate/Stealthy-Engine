# PL-4-09 — a empresa vira plugin: `empresa` e `empresa-elenco`, versáteis e fora da Stealthy

- **Estado:** em execução, autorizada pelo usuário em 2026-09-25
- **Pedido:** transformar o modo de trabalhar desta sessão em plugin, para valer em outros projetos, **sem** arrastar o domínio de engine 2D junto e **sem** obrigar o projeto novo a ter a forma da Stealthy.
- **Onde executa:** `C:\Users\brulo\Desktop\coisas\Projetos\workTree_BRUNO`, **fora deste repositório**. Nada em `SteltyEngine/` muda por este plano, exceto este arquivo.
- **Criado em:** 2026-09-25 · **Aprovado em:** 2026-09-25 · **Executado em:** —
- **Escrito pelo chefe**, como o PL-4-07, pelo mesmo motivo de custo.

---

## 1. Objetivo e limites

**Objetivo:** dois plugins que levem a cadeia de trabalho — não o projeto que a inventou — para qualquer repositório.

**Decidido pelo usuário em 2026-09-25:**

1. **Motor mais um elenco genérico pequeno.** O `empresa` leva os papéis genéricos e os workflows; o `empresa-elenco` leva cinco especialistas que servem em qualquer projeto — código, testes, documentação, infraestrutura e dados —, **com a cerca vindo de configuração, não embutida no agente**. Projeto novo funciona no primeiro dia; quem precisar de especialista de domínio acrescenta depois, com o `criar-especialista` do acervo.
2. **Nasce já com as oito medidas do PL-4-06.** Cadeia média, parada por decisão, fatia em vez do plano, piso de modelo por tipo de trabalho, faixa da auditoria por tipo de linha, sem ordem de teste para quem só edita texto, `resumeFromRunId` por padrão e teto do arquivo de memória. **Consequência assumida:** o plugin vira a **implementação de referência** do PL-4-06, e quando ele executar na Stealthy o caminho é portar de lá para cá — e não o contrário.

**A versatilidade, em uma frase:** o workflow é genérico e **a configuração do projeto viaja em `args`**. Nada de `AREAS` fixo com `engine`, `front`, `blocos` e `electron`; nada de cerca de pasta escrita dentro do agente; nada de comando de gate presumido.

**Dentro:**
- Os dois plugins, com `.claude-plugin/plugin.json` e `marketplace.json` no padrão do acervo (`rodrigo-empresa`).
- Os quatro workflows, genéricos.
- Os papéis do motor: triagem, gerente, revisor base, sênior, os dois de integração, e a Auditoria com chefe, revisor e cinco auditores.
- O elenco genérico de cinco.
- Uma **skill de instalação**, que é como o que não viaja chega ao projeto novo: ela escreve o `.claude/empresa.json` do projeto e entrega o bloco de texto que o `CLAUDE.md` precisa receber, além da lista de permissões a aplicar.
- O **verificador**, como script dentro de uma skill — é a forma que o acervo já usa (`validar.js` do `criar-especialista`).
- Git desde o primeiro commit.

**Fora:**
- Os 58 agentes da Stealthy. Domínio de engine 2D não entra.
- Qualquer tentativa de fazer o plugin escrever `CLAUDE.md`, permissões ou `planos/MODELO.md` sozinho: **plugin não carrega isso**, e fingir que carrega é pior que dizer que não.
- Juntar com o plugin `desenvolver` do acervo, que é um motor concorrente — reivindica plano, commit e o último passo antes do usuário, com memória e config próprias.

**Aceite:** num diretório vazio, ligar os dois plugins, rodar a skill de instalação e despachar uma cadeia média de verdade, sem nenhum arquivo da Stealthy presente; o verificador passando; o `git log` da junção mostrando a história desde o primeiro commit; e o **resíduo zero** da §1.1, conferido arquivo por arquivo.

### 1.1 Resíduo zero no repositório novo

**Requisito do usuário, 2026-09-29: todo o harness fica fora dos próximos repositórios.** Deixa de
ser "ser versátil", que é vago, e passa a ser contável — o que dá ao plano um critério de aceite
que dá para conferir sem julgamento.

**Some do repositório, porque o plugin carrega:** os agentes (hoje 66 arquivos), os workflows, os
hooks, as skills e o verificador. Esse pedaço **já está feito** em `workTree_BRUNO`, commitado: os
quatro workflows genéricos, os treze papéis do motor, o elenco de cinco e o verificador com sete
conferências.

**Fica no repositório, e são as únicas três exceções:**

| O quê | Por que não dá para tirar |
|---|---|
| As permissões em `.claude/settings.json` | plugin não carrega `allow`/`ask`/`deny`, **e a limitação está do lado certo**: um plugin que se autorizasse a escrever nas pastas do projeto ao ser instalado seria pior que o incômodo de aplicar à mão. A skill de instalação entrega a lista pronta; aplicar é do usuário |
| O `.claude/empresa.json` | é a configuração **daquele** projeto — áreas, cercas, comando do gate. Não é harness, é o que o harness precisa saber sobre este repositório |
| Os planos em `planos/` | são conteúdo do projeto: o registro do que foi decidido ali. O **`MODELO.md`** não conta — ver a pendência abaixo |

**Nenhum agente, nenhum workflow, nenhum verificador, e nenhuma linha de cadeia no `CLAUDE.md`.**

**D-7 — a empresa não é instalada; é apontada por sessão. Decidido pelo usuário em 2026-09-29, e
substitui parte da D-6 e o experimento E-01.**

O pedido, nas palavras dele: *não quero mais que eles sejam plugins de fato que vão a todo projeto
estarem funcionando, mas que seja necessário adicionar a pasta dos plugins para que naquele
chat/sessão o worktree seja funcional.*

**O que muda:** nada da estrutura. Manifesto, `agents/`, `workflows/` e `skills/` continuam como
estão — é a forma certa, e é o que permite apontar a pasta. O que muda é a **ativação**: em vez de
instalar no escopo do usuário e a empresa aparecer em todo projeto, a pasta é carregada **naquela
sessão**, e só nela.

**O mecanismo, e o que ainda precisa ser confirmado.** O Claude Code tem a bandeira de linha de
comando **`--plugin-dir`**, que carrega plugins de um diretório para aquela invocação — é
exatamente o que a decisão descreve. Ela é citada, por nome, na chave `disableSideloadFlags` do
schema de settings, ao lado de `--plugin-url` e `--agents`, o que confirma que existe. **O que o
chefe não confirmou:** se dá para passá-la no aplicativo de desktop, que é onde o usuário trabalha,
ou se ela só vale no terminal. **Isso precisa ser testado antes de o plano depender dela.**

**Consequência para o que já estava escrito:**
- **O experimento E-01 cai**, e com ele o hook de `SessionStart`. Ele existia para a empresa
  aparecer sozinha desde a primeira mensagem — que é o oposto do que a D-7 quer.
- **A D-6 continua válida na parte que importa:** a empresa não mora no `CLAUDE.md` do projeto. Só
  deixa de ser "skill encontrada sozinha" para ser "pasta apontada por quem abre a sessão".
- **O resíduo zero da §1.1 fica ainda mais forte:** sem instalação, nem o `enabledPlugins` do
  projeto é tocado. O que sobra no repositório continua sendo as três exceções nomeadas — e uma
  delas, o `.claude/empresa.json`, passa a ser a única marca de que aquele projeto usa a empresa.

**O que o usuário ganha com isso, e vale registrar porque é o motivo:** a empresa deixa de opinar
em projeto que não a pediu. Trabalho pequeno num repositório qualquer não carrega 13 papéis, 4
workflows e uma cadeia de auditoria; quem quer a cadeia aponta a pasta e a tem inteira.

**D-6 — a empresa deixa o `CLAUDE.md` e vira skill.** Hoje a §7 inteira mora nele. Skill é listada
para o modelo com nome e descrição, então a cadeia é encontrada quando o trabalho pede, e o
`CLAUDE.md` do projeto volta a falar só do produto — o que ele é, como o código é escrito, as
convenções. Que é o que ele deveria ser desde o começo.

**E-01 — o experimento que decide o segundo caminho.** Um hook de `SessionStart` vindo do plugin
poderia injetar as instruções direto no contexto (`hookSpecificOutput.additionalContext`), o que
tornaria a empresa presente desde a primeira mensagem, sem ninguém invocar nada. O mecanismo
aparece no schema de settings, **mas o chefe não confirmou que vale para `SessionStart` vindo de
plugin**, e o plugin não se desenha sobre o que não foi testado. Prova: um diretório vazio, o
plugin ligado, e uma sessão nova — o contexto chega ou não chega. Falhando, vale a skill da D-6,
que é certa.

**Pendente para o usuário:** o `planos/MODELO.md` é **copiado** para o projeto pela instalação, ou
fica **só no plugin**, entregue pela skill quando o Planejamento precisar? Copiar deixa um arquivo
de harness no repositório e permite o projeto adaptá-lo; não copiar mantém o resíduo em zero e
obriga todo projeto ao mesmo modelo. **Recomendação:** ficar só no plugin, porque o modelo é do
motor, e projeto que precise de outro formato de plano está pedindo outro motor.

**Consequência, e o risco dela:** isto implica, mais cedo ou mais tarde, **tirar o harness da
própria Stealthy** e passar a usá-la pelos plugins — que é a prova real de que eles funcionam, e a
mudança mais arriscada da lista. **Não antes do `PL-4-06`**, que é quando os workflows param de
mudar; hoje há planos em voo usando exatamente esses arquivos.

---

## 2. O que não viaja, e como cada um é resolvido

Apurado na documentação em 2026-09-24, e é o que decide o desenho.

| Não viaja | Como o plugin resolve |
|---|---|
| `CLAUDE.md` | a skill de instalação **entrega o texto** do bloco "A empresa" para o usuário colar, e confere depois se ele está lá |
| permissões `allow`/`ask`/`deny` | a skill entrega a lista por caminho, derivada do `empresa.json`, e **o usuário aplica** — plugin não mexe em permissão, e é bom que não mexa |
| `planos/MODELO.md` | vai como **arquivo de referência dentro da skill**, e a instalação copia para o projeto |
| `memory.md` | é do projeto; a instalação só cria o arquivo vazio com os títulos |
| nomes de agente sem prefixo | tudo passa a ser `empresa:<papel>` e `empresa-elenco:<especialista>`, e os workflows e schemas nascem com esses nomes |

---

## 3. Decisões

**D-1 — a configuração do projeto mora em `.claude/empresa.json`, e chega aos workflows por `args`.** Não há evidência de que um workflow possa ler disco; o que existe é `args`. Então o chefe lê o arquivo e passa o que interessa. O arquivo diz: as **áreas** do projeto e, por área, os especialistas e a cerca de cada um; o comando do **gate**; a lista de **prosa** que habilita a cadeia média; e os caminhos que **desqualificam** a cadeia curta.

**D-2 — a cerca sai do agente e vira parâmetro.** Na Stealthy a cerca está escrita dentro de cada um dos 58 agentes. Isso é o que os torna intransportáveis. No elenco genérico, o agente diz *como* trabalhar e recebe *onde* pela chamada — que é, aliás, o que a Stealthy já faz com o sênior, a integração e a triagem, e que provou funcionar.

**D-3 — o elenco genérico é de cinco, por tipo de trabalho e não por tecnologia:** `codigo`, `testes`, `docs`, `infra` e `dados`. Tecnologia é o que muda de projeto para projeto; tipo de trabalho, não.

**D-4 — o verificador vira skill com script.** Ele confere o `empresa.json`, o frontmatter dos agentes, os nomes chamados pelos workflows e os tetos, e roda os quatro workflows em modo seco com `agent()` falso — que é o que pegou, na Stealthy, chamada sem designação e agente inexistente.

**D-5 — o que o plugin não consegue provar, ele diz.** A instalação termina com uma lista do que o usuário ainda tem de fazer à mão, em vez de fingir que terminou.

---

## 4. Passos

| # | O que | Onde |
|---|---|---|
| P-01 | `git init`, `.gitignore`, `README.md` e o marketplace `rodrigo-empresa` | raiz da junção |
| P-02 | `empresa/`: manifesto, e os quatro workflows genéricos, já com as oito medidas | `empresa/workflows/` |
| P-03 | `empresa/agents/`: triagem, gerente, revisor, sênior, integração (2), auditoria (7) | `empresa/agents/` |
| P-04 | `empresa-elenco/`: manifesto e os cinco especialistas genéricos | `empresa-elenco/agents/` |
| P-05 | skill de instalação: `empresa.json`, o bloco do `CLAUDE.md`, a lista de permissões, o `MODELO.md` | `empresa/skills/instalar/` |
| P-06 | skill do verificador, com o script | `empresa/skills/verificar/` |
| P-07 | prova: diretório vazio, plugins ligados, uma cadeia média de verdade | fora dos dois |

**Commit por passo**, para haver base de reversão desde o começo — que foi a razão de o usuário pedir git desde o primeiro commit.

---

## 5. Riscos

| Risco | Mitigação |
|---|---|
| **Divergir do PL-4-06** daqui a duas semanas, com duas implementações das mesmas oito medidas | o plugin é a referência, e o PL-4-06 passa a portar de lá; fica escrito nos dois planos |
| **O projeto novo esquecer de aplicar as permissões**, e todo especialista parar pedindo confirmação | a skill de instalação termina com a lista e o verificador confere |
| **A generalização quebrar o que funciona hoje** na Stealthy | nada em `SteltyEngine/` muda por este plano; a Stealthy só muda quando o PL-4-06 executar, com plano próprio |
| **Elenco genérico ser genérico demais** para servir | é por isso que a cerca vem por configuração: o mesmo `elenco-codigo` é o especialista de `src/api/` num projeto e de `lib/` em outro |

## 6. Histórico

- 2026-09-25 — o usuário pediu para trabalhar nos dois frentes ao mesmo tempo e decidiu as duas perguntas de desenho: motor mais elenco genérico pequeno, e nascer já com as oito medidas do PL-4-06.
- 2026-09-26 — a equipe `plugins` entregou os quatro workflows genéricos, os treze papéis do motor, as duas skills e o verificador, em 6 commits. O verificador sai **0**: 7 conferências, 11 cenários secos nos quatro workflows e **12 entradas inválidas recusadas pelo motivo certo**.
- 2026-09-29 — **o usuário pediu resíduo zero**: todo o harness fora dos próximos repositórios. Virou a §1.1, com as três exceções nomeadas, a D-6 (a empresa sai do `CLAUDE.md` e vira skill), o experimento E-01 (o hook de `SessionStart`) e a pendência do `MODELO.md`. O aceite deixou de ser "versátil" e passou a ser contável.
