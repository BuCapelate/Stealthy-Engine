import path from 'node:path'

import layout from '../app/project/layout.json' with { type: 'json' }

import { executableBitFixer } from './linux-executable-bit.mjs'

/**
 * A configuração com que o electron-builder empacota **um** jogo.
 *
 * O que é igual em todo jogo — alvos, instalador, arquivos incluídos — mora no bloco
 * `build` do `package.json`, que o empacotador lê sozinho. O que muda de jogo para jogo
 * sai daqui e vai **por cima** dele: o `getConfig` funde os dois com `deepAssign`, e a
 * configuração passada por opção vence a do `package.json`.
 *
 * **Array não é trocada, é concatenada** (`builder-util-runtime/out/objects.js`, em
 * `assignKey`): repetir aqui uma lista que o `build` já tem — `files`, `win.target`,
 * `linux.target` — somaria as duas em vez de substituir. Por isso este módulo só traz
 * o que o `build` não tem.
 *
 * **Por que o `productName` do jogo não pode ficar só no bloco `build`:** o
 * electron-builder **apaga** esse bloco do `package.json` que vai dentro do pacote
 * (`"build"` está em `ignoredPackageMetadataProperties`,
 * `app-builder-lib/out/fileTransformer.js:59`), e aí o `app.getName()` do jogo cairia no
 * `name` da engine. Quem chega ao app em tempo de execução é o `extraMetadata`, que o
 * empacotador funde no `package.json` empacotado **antes** de limpá-lo.
 *
 * O `package.json` não aparece na lista `files` do `build` porque o empacotador o
 * acrescenta sozinho a qualquer lista que não o tenha (`fileMatcher.js:123`).
 */

/** O `main` do `package.json` é a casca do editor; o jogo empacotado abre pela dele. */
const GAME_MAIN = 'electron/game-main.cjs'

/**
 * A configuração deste jogo, para ir por cima do bloco `build` do `package.json`.
 *
 * `identity` é o que `gameIdentity` devolve. `siteDir` é a pasta do site já filtrado e
 * `dataDir` a pasta de dados, as duas montadas pelo `build-export`; elas entram em
 * `resources` com os nomes do `layout.json`, que é onde `electron/game-main.cjs` as
 * procura quando `app.isPackaged`. `outDir` é onde o instalador e a pasta saem.
 *
 * O `name` vai no `extraMetadata` porque **três coisas saem dele**, e todas dividiriam
 * jogo com jogo se ficassem no `stealthy-engine`: a pasta onde o instalador do Windows
 * grava (`APP_PACKAGE_NAME`, `app-builder-lib/out/targets/nsis/NsisTarget.js:171`), o
 * nome do `.tar.gz` do Linux e o executável de dentro dele.
 */
export function gameBuilderConfig({ identity, siteDir, dataDir, outDir }) {
  const { appId, productName, id } = identity

  // O nome do executável do Linux é dito uma vez e usado duas: no empacotamento e no
  // conserto da permissão dele. Divergindo, o conserto procuraria um arquivo que não existe.
  const executableName = id

  return {
    appId,
    productName,
    extraMetadata: { name: id, productName, main: GAME_MAIN },
    directories: { output: path.resolve(outDir) },
    extraResources: [
      { from: path.resolve(siteDir), to: layout.gameSiteFolder },
      { from: path.resolve(dataDir), to: layout.gameDataFolder },
    ],
    // O executável do Linux cai no `name` quando ninguém diz qual é o dele
    // (`linuxPackager.js:16`), e o `name` já é o `id` aqui em cima. Dito à parte, o nome
    // do arquivo que quem baixa clica deixa de depender de um campo posto por outro motivo.
    linux: { executableName },
    // O `.tar.gz` sai do Windows, onde o bit de execução não existe: sem este gancho, o
    // executável chega a quem baixa com 0o644 e o jogo não abre sem um `chmod +x`.
    afterAllArtifactBuild: executableBitFixer({ executableName }),
  }
}
