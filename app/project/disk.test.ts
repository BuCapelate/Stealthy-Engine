import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { FOLDERS } from './format'
import access from '@/electron/project-access.cjs'
import { openProject } from './open'
import { saveScene } from './save'

import type { ProjectStore } from './store'

/**
 * O caminho inteiro, do arquivo em disco até o arquivo em disco de novo: abrir,
 * mexer numa entidade e ver o arquivo mudar. Passa pela cerca da pasta do projeto,
 * a mesma que o Electron usa, e não pelo armazenamento de memória do navegador.
 */

let root: string

/** O armazenamento do editor apoiado no guarda de raiz, sem Electron no meio. */
const store: ProjectStore = {
  kind: 'electron',
  root: async () => access.currentRoot(),
  pick: async () => root,
  readFile: (relativePath) => access.readFile(relativePath),
  writeFile: (relativePath, contents) => access.writeFile(relativePath, contents),
  list: (relativePath) => access.list(relativePath),
  assetUrl: (relativePath) => `stealthy-asset://${relativePath}`,
}

const manifest = {
  format: 1,
  name: 'Jogo de teste',
  width: 320,
  height: 240,
  scale: 3,
  keys: { left: ['KeyA'], right: ['KeyD'] },
  scenes: ['fase1'],
  startScene: 'fase1',
}

const scene = {
  format: 1,
  name: 'Fase 1',
  anotacao: 'escrito à mão, e o editor não conhece',
  tileMap: {
    tileSize: 16,
    legend: { '#': 1, '.': 0 },
    rows: ['####', '#..#', '####'],
    colors: ['#2b2f3a'],
  },
  entities: [{ id: 'p1', name: 'Jogador', x: 24, y: 24, vidas: 3 }],
}

beforeEach(async () => {
  root = mkdtempSync(path.join(os.tmpdir(), 'stealthy-projeto-'))
  mkdirSync(path.join(root, 'cenas'))
  writeFileSync(path.join(root, 'projeto.json'), JSON.stringify(manifest, null, 2), 'utf8')
  writeFileSync(path.join(root, 'cenas', 'fase1.json'), JSON.stringify(scene, null, 2), 'utf8')

  await access.openRoot(root)
})

afterEach(() => {
  access.closeRoot()
  rmSync(root, { recursive: true, force: true })
})

/** O que está gravado agora no arquivo da cena. */
function onDisk(): string {
  return readFileSync(path.join(root, 'cenas', 'fase1.json'), 'utf8')
}

describe('abrir, mexer e gravar', () => {
  test('a entidade movida chega ao arquivo e volta na próxima abertura', async () => {
    const opened = await openProject(store, root)
    expect(opened.scene.entities[0].x).toBe(24)

    const edited = {
      ...opened.scene,
      entities: [{ ...opened.scene.entities[0], x: 200, visible: false }],
    }
    await saveScene(store, opened.sceneName, edited, opened.rawScene)

    const again = await openProject(store, root)
    expect(again.scene.entities[0].x).toBe(200)
    expect(again.scene.entities[0].visible).toBe(false)
  })

  test('o que o editor não conhece continua no arquivo depois de gravar', async () => {
    const opened = await openProject(store, root)
    await saveScene(store, opened.sceneName, opened.scene, opened.rawScene)

    const text = onDisk()
    expect(text).toContain('escrito à mão, e o editor não conhece')
    expect(text).toContain('"vidas": 3')
  })

  test('grava texto indentado, para o diff do git mostrar só o que mudou', async () => {
    const opened = await openProject(store, root)
    await saveScene(store, opened.sceneName, opened.scene, opened.rawScene)

    expect(onDisk()).toContain('\n      "x": 24')
    expect(onDisk().endsWith('}\n')).toBe(true)
  })

  test('a lista de assets vem da pasta do projeto', async () => {
    await access.writeFile('assets/heroi.png', 'nao e imagem de verdade')
    expect(await store.list(FOLDERS.assets)).toEqual(['heroi.png'])
  })
})
