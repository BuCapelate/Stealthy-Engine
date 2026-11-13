import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'

import exportPackager from './export-packager.cjs'

/**
 * O empacotamento do jogo é um processo filho de minutos; aqui ele é um `spawn` de mentira que
 * só fala o que o teste manda, porque nenhum teste roda o electron-builder de verdade.
 */

const kitDir = mkdtempSync(path.join(os.tmpdir(), 'stealthy-kit-'))
const request = { exportDir: 'saida', outDir: path.join('saida', 'jogo-pronto'), kitDir, version: '1.2.3' }

afterAll(() => rmSync(kitDir, { recursive: true, force: true }))

type Call = { command: string; args: string[]; options: { env: Record<string, string> } }

/** Um filho que escreve os pedaços em `stdout`/`stderr` e fecha com `code`. */
function fakeSpawn(script: {
  stdout?: string[]
  stderr?: string[]
  code?: number
  error?: Error
  alive?: boolean
}) {
  const calls: Call[] = []
  const killed = { count: 0 }
  const spawn = (command: string, args: string[], options: Call['options']) => {
    calls.push({ command, args, options })
    const child = Object.assign(new EventEmitter(), {
      stdout: new EventEmitter(),
      stderr: new EventEmitter(),
      pid: 4321,
      kill: () => {
        killed.count += 1
      },
    })
    if (script.alive) return child
    queueMicrotask(() => {
      if (script.error) return child.emit('error', script.error)
      for (const chunk of script.stdout ?? []) child.stdout.emit('data', Buffer.from(chunk))
      for (const chunk of script.stderr ?? []) child.stderr.emit('data', Buffer.from(chunk))
      child.emit('close', script.code ?? 0)
    })
    return child
  }
  return { spawn, calls, killed }
}

describe('packageGame', () => {
  test('cada linha vira progresso, inclusive a que chega partida em dois pedaços', async () => {
    const { spawn } = fakeSpawn({
      stdout: ['empacotando plata', 'forma=win32\n', 'alvo nsis\r\n', '{"artifacts":["a.exe"]}\n'],
    })
    const lines: string[] = []

    await exportPackager.packageGame({ ...request, spawn, onProgress: (line: string) => lines.push(line) })

    expect(lines).toEqual(['empacotando plataforma=win32', 'alvo nsis'])
  })

  test('saída 0 com a linha JSON resolve com os artefatos', async () => {
    const artifacts = ['saida/jogo-pronto/Jogo Instalador.exe', 'saida/jogo-pronto/jogo.tar.gz']
    const { spawn } = fakeSpawn({ stdout: ['uma linha\n', `${JSON.stringify({ artifacts })}\n`] })

    await expect(exportPackager.packageGame({ ...request, spawn })).resolves.toEqual(artifacts)
  })

  test('saída diferente de 0 rejeita com a frase em pt-BR que diz onde e o que fazer', async () => {
    const { spawn } = fakeSpawn({ stdout: ['começou\n'], stderr: ['quebrou aqui\n'], code: 1 })

    const failure = exportPackager.packageGame({ ...request, spawn })

    await expect(failure).rejects.toThrow(/^Gerar o jogo: o empacotamento não terminou \(saída 1\)/)
    await expect(failure).rejects.toThrow(/quebrou aqui/)
    await expect(failure).rejects.toThrow(/gere de novo/)
  })

  test('saída 0 sem a linha dos artefatos também rejeita', async () => {
    const { spawn } = fakeSpawn({ stdout: ['só progresso\n'] })

    await expect(exportPackager.packageGame({ ...request, spawn })).rejects.toThrow(/^Gerar o jogo:/)
  })

  test('kit ausente rejeita dizendo o que fazer, sem iniciar processo', async () => {
    const { spawn, calls } = fakeSpawn({})
    const missing = path.join(kitDir, 'nao-existe')

    await expect(
      exportPackager.packageGame({ ...request, kitDir: missing, kitMissingAdvice: 'Rode o preparo.', spawn }),
    ).rejects.toThrow(/^Gerar o jogo: o empacotador não está em .*Rode o preparo\.$/)
    expect(calls).toEqual([])
  })

  test('processo que não inicia rejeita em pt-BR', async () => {
    const { spawn } = fakeSpawn({ error: Object.assign(new Error('spawn'), { code: 'ENOENT' }) })

    await expect(exportPackager.packageGame({ ...request, spawn })).rejects.toThrow(
      /^Gerar o jogo: não foi possível iniciar o empacotador/,
    )
  })

  test('roda o Electron como Node, sem asar e com o cache do kit', async () => {
    const { spawn, calls } = fakeSpawn({ stdout: ['{"artifacts":[]}\n'] })

    await exportPackager.packageGame({ ...request, spawn })

    const [call] = calls
    expect(call.command).toBe(process.execPath)
    expect(call.args[0]).toBe(path.join(kitDir, 'tools', 'package-game.mjs'))
    expect(JSON.parse(call.args[1])).toEqual(request)
    expect(JSON.parse(call.args[1]).version).toBe('1.2.3')
    expect(call.options.env.ELECTRON_RUN_AS_NODE).toBe('1')
    expect(call.options.env.ELECTRON_NO_ASAR).toBe('1')
    expect(call.options.env.ELECTRON_BUILDER_CACHE).toBe(path.join(kitDir, 'eb-cache'))
  })

  test('encerrar mata o filho vivo, e o que já terminou não é morto', async () => {
    const running = fakeSpawn({ alive: true })
    const pending = exportPackager.packageGame({ ...request, spawn: running.spawn })
    pending.catch(() => {})

    exportPackager.stopPackaging({ platform: 'linux' })

    expect(running.killed.count).toBe(1)

    const finished = fakeSpawn({ stdout: ['{"artifacts":[]}\n'] })
    await exportPackager.packageGame({ ...request, spawn: finished.spawn })
    exportPackager.stopPackaging({ platform: 'linux' })

    expect(finished.killed.count).toBe(0)
  })

  test('no Windows encerra a árvore inteira por taskkill, sem shell, e não chama kill', () => {
    const running = fakeSpawn({ alive: true })
    exportPackager.packageGame({ ...request, spawn: running.spawn }).catch(() => {})
    const runs: Array<[string, string[]]> = []

    exportPackager.stopPackaging({
      platform: 'win32',
      run: (command: string, args: string[]) => runs.push([command, args]),
    })

    expect(runs).toEqual([['taskkill', ['/pid', '4321', '/T', '/F']]])
    expect(running.killed.count).toBe(0)
  })
})
