import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { build } from 'electron-builder'

import layout from '../app/project/layout.json' with { type: 'json' }

import { gameBuilderConfig, resolveGameIcon } from './game-packaging.mjs'
import { gameIdentity } from './game-identity.mjs'

/**
 * O empacotador do jogo, chamado pela engine instalada num processo à parte (o Electron como
 * Node), com o kit montado ao lado. Recebe por argumento um JSON `{ exportDir, outDir, kitDir }`,
 * escreve cada linha do electron-builder no stdout e termina com uma linha `{ "artifacts": [...] }`.
 */

/** O Electron que o kit leva é o dos zips: `electron-v<versão>-<plataforma>-<arquitetura>.zip`. */
function electronVersionIn(electronDist) {
  for (const name of readdirSync(electronDist)) {
    const match = /^electron-v(\d+\.\d+\.\d+[^-]*)-.+\.zip$/.exec(name)
    if (match) return match[1]
  }
  throw new Error(`Não há zip do Electron em ${electronDist}. Reinstale a engine.`)
}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

/** Raso, mas o objeto que os dois definem (o `linux`) se junta, com o do jogo por cima. */
function mergeConfigs(base, game) {
  const merged = { ...base, ...game }
  for (const key of Object.keys(game)) {
    if (isPlainObject(base[key]) && isPlainObject(game[key])) merged[key] = { ...base[key], ...game[key] }
  }
  return merged
}

async function packageGame({ exportDir, outDir, kitDir, version }) {
  const dataDir = path.join(exportDir, layout.gameDataFolder)
  const project = JSON.parse(readFileSync(path.join(dataDir, layout.projectFile), 'utf8').replace(/^\uFEFF/, ''))
  const identity = gameIdentity(project)

  const { iconFile, problem } = resolveGameIcon(dataDir, project.icon)
  if (problem) console.log(`Aviso: ${problem}`)

  const electronDist = path.join(kitDir, 'electron-dist')
  const kitConfig = JSON.parse(readFileSync(path.join(kitDir, 'game-builder.json'), 'utf8'))

  const appDir = mkdtempSync(path.join(os.tmpdir(), 'stealthy-game-app-'))
  try {
    cpSync(path.join(kitDir, 'app-files'), appDir, { recursive: true })
    writeFileSync(
      path.join(appDir, 'package.json'),
      JSON.stringify({
        name: 'stealthy-game',
        version,
        main: 'electron/game-main.cjs',
        // Sem isto o empacotador chama `npm list`, e quem usa a engine não tem npm.
        packageManager: 'traversal',
      }),
    )

    const built = await build({
      projectDir: appDir,
      config: {
        ...mergeConfigs(
          kitConfig,
          gameBuilderConfig({
            identity,
            siteDir: path.join(exportDir, layout.gameSiteFolder),
            dataDir,
            outDir,
            iconFile,
          }),
        ),
        electronVersion: electronVersionIn(electronDist),
        electronDist,
        npmRebuild: false,
      },
      win: ['nsis', 'dir'],
      linux: ['tar.gz'],
      x64: true,
      publish: 'never',
    })
    // O alvo `dir` não emite artefato, e o `.blockmap` do instalador não é coisa de quem joga.
    const unpacked = path.join(outDir, 'win-unpacked')
    const files = built.filter((file) => !file.endsWith('.blockmap'))
    return existsSync(unpacked) ? [...files, unpacked] : files
  } finally {
    rmSync(appDir, { recursive: true, force: true })
  }
}

const artifacts = await packageGame(JSON.parse(process.argv[2]))
console.log(JSON.stringify({ artifacts }))
