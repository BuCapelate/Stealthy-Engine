const { spawn: nodeSpawn, spawnSync } = require('node:child_process')
const { existsSync } = require('node:fs')
const path = require('node:path')

/**
 * Gera o jogo pronto (instalador, pasta do Windows e `.tar.gz` do Linux) a partir da pasta que a
 * exportação montou, sem internet: o electron-builder, o Electron e o cache dele viajam no kit
 * que a engine instalada leva.
 *
 * O empacotador roda **num processo à parte**, o próprio Electron como Node, porque dura minutos e
 * não pode congelar a casca. `ELECTRON_NO_ASAR` é necessário: com o suporte a asar ligado, a
 * extração do `default_app.asar` do jogo quebra.
 */

/** Onde o erro aconteceu, porque a frase que chega ao editor tem de dizer isso. */
const WHERE = 'Gerar o jogo'

const PACKAGER_SCRIPT = ['tools', 'package-game.mjs']

/** Quantas linhas da saída viram contexto da frase de erro. */
const ERROR_TAIL_LINES = 3

const KIT_MISSING_ADVICE = 'Reinstale a engine e gere de novo.'

const FAILED_ADVICE =
  'Confira se há espaço em disco e se nenhum arquivo da pasta jogo-pronto está aberto em outro ' +
  'programa, e gere de novo. Se continuar, reinstale a engine: o empacotador que ela leva pode ' +
  'estar incompleto.'

/**
 * Os filhos em curso. Sem esta referência, fechar a engine durante os minutos do empacotamento
 * deixava o filho rodando sobre a mesma pasta de saída, e exportar de novo subia um segundo.
 */
const running = new Set()

/**
 * Encerra os empacotadores em curso; é o que a casca chama ao fechar. No Windows `kill()` mata só
 * o filho, e o instalador (makensis), que é neto e leva a maior parte do tempo, seguiria
 * escrevendo na pasta de saída: por isso a árvore inteira cai por `taskkill`, sem shell.
 *
 * @param {{ platform?: string, run?: (command: string, args: string[], options: object) => unknown }} [options]
 */
function stopPackaging({ platform = process.platform, run = spawnSync } = {}) {
  for (const child of running) {
    if (platform === 'win32' && child.pid !== undefined) {
      run('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    } else {
      child.kill()
    }
  }
  running.clear()
}

/** A linha final do empacotador, a única que é JSON: `{ "artifacts": [...] }`. */
function artifactsIn(line) {
  if (!line.startsWith('{')) return null
  try {
    const parsed = JSON.parse(line)
    return Array.isArray(parsed.artifacts) ? parsed.artifacts : null
  } catch {
    return null
  }
}

/** Quebra o fluxo em linhas inteiras: um pedaço de `data` pode terminar no meio de uma. */
function lineSplitter(onLine) {
  let pending = ''
  return {
    push(chunk) {
      pending += chunk.toString()
      const lines = pending.split(/\r?\n/)
      pending = lines.pop()
      lines.forEach(onLine)
    },
    flush() {
      if (pending !== '') onLine(pending)
      pending = ''
    },
  }
}

/**
 * Roda o empacotador e resolve com a lista de arquivos gerados. Cada linha que ele escreve vai a
 * `onProgress`. Rejeita com uma frase em pt-BR que diz onde e o que fazer.
 *
 * @param {{ exportDir: string, outDir: string, kitDir: string, version: string,
 *   kitMissingAdvice?: string, spawn?: Function, onProgress?: (line: string) => void }} options
 * @returns {Promise<string[]>}
 */
function packageGame({ exportDir, outDir, kitDir, version, kitMissingAdvice = KIT_MISSING_ADVICE, spawn = nodeSpawn, onProgress = () => {} }) {
  if (!existsSync(kitDir)) {
    return Promise.reject(
      new Error(`${WHERE}: o empacotador não está em ${kitDir}. ${kitMissingAdvice}`),
    )
  }

  return new Promise((resolve, reject) => {
    const request = JSON.stringify({ exportDir, outDir, kitDir, version })
    const child = spawn(process.execPath, [path.join(kitDir, ...PACKAGER_SCRIPT), request], {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        ELECTRON_NO_ASAR: '1',
        ELECTRON_BUILDER_CACHE: path.join(kitDir, 'eb-cache'),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })

    running.add(child)
    let artifacts = null
    const tail = []

    const handleLine = (line) => {
      if (line.trim() === '') return
      const found = artifactsIn(line)
      if (found) {
        artifacts = found
        return
      }
      tail.push(line)
      if (tail.length > ERROR_TAIL_LINES) tail.shift()
      onProgress(line)
    }
    const stdout = lineSplitter(handleLine)
    const stderr = lineSplitter(handleLine)
    child.stdout.on('data', (chunk) => stdout.push(chunk))
    child.stderr.on('data', (chunk) => stderr.push(chunk))

    child.on('error', (error) => {
      running.delete(child)
      reject(
        new Error(`${WHERE}: não foi possível iniciar o empacotador. ${FAILED_ADVICE}`, {
          cause: error?.code ?? error?.message,
        }),
      )
    })

    child.on('close', (code) => {
      running.delete(child)
      stdout.flush()
      stderr.flush()
      if (code === 0 && artifacts !== null) {
        resolve(artifacts)
        return
      }
      const detail = tail.length > 0 ? ` Última mensagem: ${tail.join(' | ')}.` : ''
      reject(
        new Error(`${WHERE}: o empacotamento não terminou (saída ${code}).${detail} ${FAILED_ADVICE}`, {
          cause: tail.join('\n'),
        }),
      )
    })
  })
}

module.exports = { packageGame, stopPackaging, WHERE }
