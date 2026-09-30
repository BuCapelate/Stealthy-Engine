import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildGameData } from './build-game.mjs'

/**
 * Abre um projeto na casca do jogo exportado, sem instalador: é o jeito de ver o jogo
 * rodando sozinho, sem servidor e sem editor, antes de empacotar.
 *
 * Uso: npm run jogo:local -- [pasta do projeto] [--sem-build] [--imagem arquivo.png]
 *   --sem-build  reaproveita o `out/` do último `next build`
 *   --imagem     grava uma imagem da janela depois de alguns segundos e fecha
 */

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

const USAGE = 'Uso: npm run jogo:local -- [pasta do projeto] [--sem-build] [--imagem arquivo.png]'

function stop(message) {
  console.error(message)
  console.error(USAGE)
  process.exit(1)
}

function readArguments(args) {
  const options = { projectDir: 'examples/projeto-exemplo', skipBuild: false, capture: undefined }
  let hasProject = false

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]

    if (arg === '--sem-build') {
      options.skipBuild = true
    } else if (arg === '--imagem') {
      const value = args[i + 1]
      if (value === undefined || value.startsWith('-')) stop('--imagem precisa do caminho do arquivo .png.')
      options.capture = path.resolve(value)
      i++
    } else if (arg.startsWith('-')) {
      stop(`Opção desconhecida: ${arg}.`)
    } else if (hasProject) {
      stop(`Uma pasta de projeto por vez, e vieram duas: ${options.projectDir} e ${arg}.`)
    } else {
      options.projectDir = arg
      hasProject = true
    }
  }

  return options
}

/**
 * Sem shell: com ele, um caminho com espaço se quebra em dois argumentos. Por isso os
 * comandos rodam pelo próprio Node, e o Electron pelo caminho que o pacote dele devolve.
 */
function run(command, commandArgs, env) {
  const result = spawnSync(command, commandArgs, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  })
  if (result.error) stop(`Não deu para rodar ${command}: ${result.error.message}`)
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const options = readArguments(process.argv.slice(2))

if (!options.skipBuild) run(process.execPath, [require.resolve('next/dist/bin/next'), 'build'])

const dataDir = path.join(root, 'dist', 'jogo-local', 'dados')
// `semearId: false` porque isto é prévia: ver o jogo rodando não pode mexer no `projeto.json`
// do usuário, que costuma estar no controle de versão dele. Quem grava a identidade é a
// exportação de verdade.
const { problems } = buildGameData(options.projectDir, dataDir, { semearId: false })
if (problems.length > 0) {
  for (const problem of problems) console.error(problem)
  process.exit(1)
}

run(require('electron'), ['electron/game-main.cjs'], {
  STEALTHY_GAME_SITE: path.join(root, 'out'),
  STEALTHY_GAME_DATA: dataDir,
  // O save fica ao lado dos dados, no lugar de "ao lado do executável", que aqui seria
  // o Electron dentro do node_modules.
  STEALTHY_GAME_SAVE_DIR: path.dirname(dataDir),
  ...(options.capture ? { STEALTHY_GAME_CAPTURE: options.capture } : {}),
})
