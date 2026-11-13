const path = require('node:path')
const { pathToFileURL } = require('node:url')

/**
 * O que o canal `project:export` decide, fora do arquivo que fala com o Electron.
 *
 * **A montagem da pasta é a parte de pedido e resposta**: uma chamada síncrona que confere tudo
 * antes de escrever e responde uma lista de problemas. O electron-builder é de outra natureza —
 * minutos de processo filho, saída que alguém precisa ver enquanto corre —, e por isso não roda
 * aqui: o mesmo canal `project:export` pergunta o formato no `main.cjs` e, no jogo pronto,
 * empacota em processo à parte (`electron/export-packager.cjs`), com progresso.
 *
 * A origem da exportação **não vem do renderer**: é a raiz aberta na cerca de disco
 * (`project-access.cjs`). O destino é o que o usuário escolhe no seletor de pasta, do lado do
 * sistema. O renderer só pede; ele não diz de onde nem para onde.
 */

/** Onde o erro aconteceu, porque a frase que chega ao editor tem de dizer isso. */
const WHERE = 'Exportar o jogo'

/** A frase da cerca de disco para projeto nenhum aberto. É a mesma do `project-access.cjs`. */
const NO_PROJECT_OPEN = 'Nenhum projeto aberto.'

/** O módulo que monta a pasta do jogo exportado. */
const EXPORT_TOOL = path.join(__dirname, '..', 'tools', 'build-export.mjs')

/**
 * A frase para a montagem que não carregou: `tools/` que não veio no pacote, módulo que não
 * abre, `buildExportFolder` renomeado. O problema é da instalação da engine, e não do destino
 * que o usuário escolheu — dizer "não deu para montar a pasta X" aqui o mandava trocar de pasta
 * e dar permissão sem nada resolver, que foi o defeito achado na auditoria da onda B1.
 */
const TOOL_UNAVAILABLE =
  'a montagem do jogo não carregou. O problema é da instalação da engine, não da pasta que você ' +
  'escolheu, e nada foi criado no disco. Reinstale a engine e tente de novo.'

/** O motivo fixo do `reject` que vem sem valor: sem ele o motivo saía como "undefined". */
const UNKNOWN_REASON = 'o sistema não informou o motivo'

/**
 * A frase do pedido que chega enquanto outro está em voo. Duplo clique no botão manda dois
 * `project:export`: sem esta recusa abriam dois seletores de pasta e corriam duas montagens, e
 * com o mesmo destino a segunda apaga e recopia por cima da primeira.
 */
const EXPORT_IN_PROGRESS =
  'já tem uma exportação acontecendo. Espere ela terminar antes de pedir outra — duas montagens ' +
  'ao mesmo tempo apagariam o trabalho uma da outra.'

/**
 * A montagem da pasta, carregada na hora. `import()` e não `require`: o módulo é ESM e esta
 * casca é CJS. O caminho vira URL porque no Windows `C:\...` não é especificador válido de
 * import — sem isso a letra do disco viraria um esquema de URL.
 */
async function loadBuildExportFolder() {
  const tool = await import(pathToFileURL(EXPORT_TOOL).href)
  return tool.buildExportFolder
}

/**
 * O motivo do erro em uma linha, para o desenvolvedor ler no `cause`. Sem a pilha do Node, que
 * não diz nada a quem usa o editor.
 *
 * Isto **não** vai para a frase do usuário. O código do sistema — `EACCES`, `ENOENT` — não diz a
 * ele o que fazer, e a tradução desses códigos para pt-BR já existe na cerca de disco
 * (`project-access.cjs`), que a mantém privada: copiá-la para cá criaria duas verdades para o
 * mesmo texto, que é o defeito que esta rodada já teve com o nome da pasta `site`.
 */
function reasonOf(error) {
  const reason = error?.code ?? error?.message ?? (typeof error === 'string' ? error : null)
  return typeof reason === 'string' && reason.trim() !== '' ? reason : UNKNOWN_REASON
}

/**
 * A frase do imprevisto no meio da montagem: o disco que saiu, o arquivo preso por outro
 * programa. Ela não afirma que o destino ficou intacto, porque a marca de exportação já pode
 * estar lá — ver o aviso no JSDoc de `exportProject`.
 *
 * E ela **não culpa só o destino**: o que cai aqui também nasce do lado do projeto — a montagem
 * copia cenas e assets, e um deles preso por outro programa para tudo — ou de um arquivo da
 * engine. Mandar conferir apenas a pasta escolhida fazia o usuário trocar de pasta e dar
 * permissão sem nada resolver, que é o mesmo defeito de atribuição que o `TOOL_UNAVAILABLE`
 * existe para evitar, por outro caminho.
 */
function buildStopped(exportDir) {
  return (
    `não deu para montar a pasta ${exportDir}: a montagem parou no meio e o jogo não saiu. Pode ` +
    'ter ficado coisa dentro dessa pasta, e exportar de novo para ela substitui o que ficou. ' +
    'Confira se dá para escrever nessa pasta, se ela não está aberta em outro programa e se ' +
    'nenhum arquivo do projeto está preso por outro programa.'
  )
}

/**
 * Exporta o projeto aberto para a pasta que o usuário escolher.
 *
 * Devolve `null` quando o usuário cancela e `{ exportDir, problems }` quando ele escolhe:
 * lista vazia é a exportação que deu certo, e cada problema é uma frase pronta para ler.
 *
 * **Problema não é erro**, e os problemas vêm em duas classes, que deixam o disco diferente:
 *
 * - **Conferido antes da primeira escrita:** site do jogo que ainda não foi gerado, pasta de
 *   saída que é um arquivo, que tem coisa de outra coisa dentro ou que é atalho para outro
 *   lugar. A montagem confere isso antes de tocar no disco, e **nada é criado**: o destino fica
 *   exatamente como estava.
 * - **Achado depois da marca de exportação:** script que não compila, asset com nome impróprio,
 *   `projeto.json` ilegível. A montagem cria a pasta de saída e grava a marca dentro dela
 *   **antes** de copiar qualquer coisa, de propósito, para que uma montagem interrompida siga
 *   reconhecível e a próxima possa substituí-la. Quando o problema aparece aqui, **ficam no
 *   destino a pasta nova e a marca**; se a interrupção tiver vindo depois, no meio da cópia,
 *   fica também a `dados/` montada e a `site/` pela metade.
 *
 * **Aviso para quem montar a mensagem do botão:** a frase mostrada ao usuário **não pode afirmar
 * que nada ficou no destino**, porque na segunda classe ficou. O que vale para as duas é que o
 * jogo não saiu e que exportar de novo para a mesma pasta substitui o que ficou lá.
 *
 * É por isso que esta função não cria pasta nenhuma por conta própria: a conferência e a escrita
 * moram no mesmo lugar, e um `mkdir` adiantado aqui deixaria pasta pela metade também na primeira
 * classe, onde hoje não fica nada.
 *
 * `siteDir` é de onde copiar o site do jogo e vem de quem liga a função (o `main.cjs`), nunca do
 * renderer; sem ele a montagem usa o `out/` do repositório. Na engine instalada esse `out/` não
 * existe, e o site mora em `resources`.
 *
 * Levanta erro para o que o editor não devia ter pedido — exportar sem projeto aberto —, para a
 * montagem que não está instalada junto com o editor, e para o que ninguém previu, traduzido,
 * porque esta é a borda com quem usa a engine.
 *
 * **Ela não tem trava própria:** quem a ligar num canal passa por `oneExportAtATime`, senão dois
 * pedidos ao mesmo tempo montam duas vezes sobre o mesmo destino.
 *
 * @param {{ projectRoot: () => unknown, chooseFolder: () => Promise<unknown>, siteDir?: string, loadBuild?: () => Promise<unknown> }} options
 */
async function exportProject({
  projectRoot,
  chooseFolder,
  siteDir,
  loadBuild = loadBuildExportFolder,
}) {
  const projectDir = projectRoot()
  if (typeof projectDir !== 'string') {
    throw new Error(`${WHERE}: ${NO_PROJECT_OPEN}`)
  }

  // A montagem carrega fora do try da montagem, e antes de o seletor abrir: instalação
  // incompleta não é problema do destino, e fazer o usuário escolher uma pasta para só então
  // dizer isso o mandava escolher outra em vez de consertar a instalação.
  let buildFolder
  try {
    buildFolder = await loadBuild()
  } catch (error) {
    throw new Error(`${WHERE}: ${TOOL_UNAVAILABLE}`, { cause: reasonOf(error) })
  }

  // O módulo que carrega sem exportar a função cai aqui, e não no try da montagem: chamar
  // `undefined` lá viraria "não deu para montar a pasta", que é a frase do destino.
  if (typeof buildFolder !== 'function') {
    throw new Error(`${WHERE}: ${TOOL_UNAVAILABLE}`, {
      cause: `${EXPORT_TOOL} não exporta buildExportFolder`,
    })
  }

  const exportDir = await chooseFolder()
  if (typeof exportDir !== 'string') return null

  let result
  try {
    result = await buildFolder(projectDir, exportDir, siteDir ? { siteDir } : {})
  } catch (error) {
    // O que chega aqui é o que a montagem não previu: o disco que saiu no meio. Sem esta
    // tradução a frase do Node chegaria ao editor em inglês.
    throw new Error(`${WHERE}: ${buildStopped(exportDir)}`, { cause: reasonOf(error) })
  }

  return { exportDir, problems: result.problems }
}

/**
 * Liga a exportação a **um pedido em voo por vez**, e devolve a função que o canal registra.
 *
 * A trava mora no processo principal, e não no botão: o renderer pode desabilitá-lo enquanto a
 * montagem corre, mas ele não é de confiar — duplo clique, uma tela recarregada no meio ou um
 * `invoke` repetido chegam ao canal do mesmo jeito. Sem trava, o segundo pedido abre um segundo
 * seletor de pasta e, com o mesmo destino, a segunda montagem apaga e recopia por cima da
 * primeira, e volta a mexer no `projeto.json` de quem usa a engine.
 *
 * O segundo pedido é **recusado**, e não atendido com a resposta do primeiro. Devolver a mesma
 * promessa seria mais quieto, mas diria ao segundo pedido que o jogo saiu numa pasta que ele não
 * escolheu — e o segundo clique pode ser justamente o de quem quer outro destino. É a mesma
 * família da promessa falsa que a auditoria da onda B1 pegou. A recusa é uma frase em pt-BR que o
 * editor mostra, e quem pediu fica sabendo o que aconteceu.
 *
 * O "em voo" é o `inFlight` deste fecho, criado uma vez por ligação, e não um estado escondido no
 * módulo: estado de módulo contaminaria um teste com o anterior, e aí não haveria como provar a
 * trava.
 * Quem garante que existe **uma** ligação é o `main.cjs`, que registra o canal uma vez só.
 *
 * A função devolvida **não recebe nem repassa argumento**: o que o `invoke` trouxer do renderer
 * morre aqui. Com um spread no lugar, bastaria a exportação ganhar um destino, um `siteDir` ou um
 * `semearId` por parâmetro para ele passar a sair do renderer sem ninguém reescrever uma linha de
 * validação — e são justo esses que decidem onde escrever e de onde copiar.
 */
function oneExportAtATime(runExport) {
  let inFlight = false

  return async () => {
    // A conferência e a marca ficam antes de qualquer `await`: com um `await` entre as duas, os
    // dois pedidos do duplo clique passariam os dois pela brecha.
    if (inFlight) {
      throw new Error(`${WHERE}: ${EXPORT_IN_PROGRESS}`)
    }
    inFlight = true

    try {
      return await runExport()
    } finally {
      // Solta também quando a exportação falha: sem isso, um erro travava o canal e exportar só
      // voltaria a funcionar depois de fechar o editor.
      inFlight = false
    }
  }
}

module.exports = {
  exportProject,
  oneExportAtATime,
  loadBuildExportFolder,
  WHERE,
  NO_PROJECT_OPEN,
  TOOL_UNAVAILABLE,
  UNKNOWN_REASON,
  EXPORT_IN_PROGRESS,
}
