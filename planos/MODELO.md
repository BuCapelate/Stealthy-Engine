# PL-&lt;fase&gt;-&lt;nn&gt; — &lt;assunto&gt;

> Modelo dos planos da Stealthy Engine. Todo pedido de alteração vira um plano como este, escrito e
> endurecido pela equipe de Planejamento e aprovado pelo usuário antes de qualquer execução. O
> resumo que chega ao usuário (objetivo, arquivos, até 5 passos, riscos, decisões pendentes) sai
> daqui. Seção que não se aplica fica, com "Não se aplica" e o motivo.

- **Estado:** rascunho · endurecido · aprovado · executado · obsoleto
- **Pedido:** a frase do usuário, como ele disse
- **Criado em:** AAAA-MM-DD · **Aprovado em:** — · **Executado em:** —
- **Fase:** a fase do [plan.md](../plan.md) a que pertence
- **Mudança significativa (CLAUDE.md §7):** sim ou não, e por quê

---

## 1. Objetivo e limites

*Especialista: escopo.*

**Objetivo:** uma frase.

**Dentro:** o que este plano entrega.

**Fora:** o que fica de fora de propósito, e onde isso é tratado, se for.

**Aceite:** como o usuário reconhece que ficou pronto.

## 2. Código conferido

*Especialista: leitura do código.*

O que foi aberto e o que foi constatado. Nenhum arquivo, função ou tipo entra nos passos sem estar
aqui.

| Arquivo / símbolo | Constatado |
|---|---|
| `caminho/arquivo.ts` → `nomeDaFunção` | o que ele faz hoje e o que importa para o plano |

## 3. Decisões

*Especialista: decisões.*

**Travadas:** decisões já tomadas (pelo usuário, pelo `spec.md` ou pelo `memory.md`) que o plano
respeita, com a origem.

**Condicionadas:** decisões que dependem de um experimento, com o experimento e o critério.

**Pendentes para o usuário:**

1. **Pergunta.** Recomendação: … Alternativa: … O que muda com cada uma: …

## 4. Passos

*Especialista: distribuição, com a prova conferida pelo especialista de riscos.*

### P-01 — título que diz o que muda

- **Equipe e especialista:** `stealthy-<área>-<especialista>`
- **Depende de:** P-nn, ou nenhum
- **Arquivos:** os que cria ou altera
- **Tamanho:** P (uma sentada) · M (algumas horas) · G (quebrar antes de começar)
- **Pronto quando:**
  - [ ] critério verificável
- **Prova:** teste, prova por reversão, gate, casca, navegador

## 5. Distribuição em ondas

*Especialista: distribuição.*

Por equipe: quais passos rodam juntos. Numa mesma onda, dois especialistas nunca dividem arquivo.

| Equipe | Onda | Passos | Especialistas |
|---|---|---|---|
| Engine | 1 | P-01, P-02 | `som-save`, `api` |

A equipe de Documentação entra depois das equipes de código. A auditoria independente fecha a
execução.

## 6. Riscos

*Especialista: riscos e prova.*

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| … | baixa · média · alta | baixo · médio · alto | passo ou prova que segura |

**O que sobra:** riscos que continuam depois das mitigações, ditos com franqueza.

## 7. Endurecimento

*Revisor base e gerente de Planejamento.*

| Gravidade | Seção | Problema | Como foi resolvido |
|---|---|---|---|
| bloqueia · alta · média · baixa | … | … | … |

O plano só vai ao usuário sem `bloqueia` nem `alta` aberto.

## 8. Histórico

- AAAA-MM-DD — o que aconteceu com o plano
