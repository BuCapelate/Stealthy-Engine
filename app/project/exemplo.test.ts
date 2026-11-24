import { beforeAll, describe, expect, test } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import { FIXED_STEP, Scene } from '@/engine'
import { ownershipOf } from '@/blocks'
import { loadCompiler } from './compile'
import { ModuleRegistry } from './ModuleRegistry'
import { entityClassFrom } from './scripts'
import { populateScene } from './load'
import { readSceneFile } from './validate'
import { scenePath, scriptPath } from './format'

import type { Entity, InputState } from '@/engine'
import type { PlacedEntity } from './load'

/**
 * O caminho inteiro do usuário, com os arquivos de verdade: o TypeScript que ele
 * escreveu compila, vira classe, e a classe move a entidade dentro da cena.
 *
 * Fica aqui e não no navegador porque uma prévia depende de a janela estar na frente
 * para receber quadros; um teste não depende de nada disso e roda em todo commit.
 *
 * Mora em app/, e não em examples/, porque a seta de dependência aponta para cá: o
 * exemplo entra como arquivo de entrada, e não como código que importa o editor.
 */

const root = path.join(import.meta.dirname, '..', '..', 'examples', 'projeto-exemplo')

/** Uma entrada de mentira, que responde o que o teste mandar segurar. */
class FakeInput implements InputState {
  held = new Set<string>()

  isHeld = (action: string) => this.held.has(action)
  wasPressed = () => false
  wasReleased = () => false
  axis = (negative: string, positive: string) =>
    (this.held.has(positive) ? 1 : 0) - (this.held.has(negative) ? 1 : 0)
  pointer = { x: 0, y: 0, screenX: 0, screenY: 0, wheel: 0 as const, onScreen: false }
}

let registry: ModuleRegistry

beforeAll(async () => {
  await loadCompiler()

  // Só os .ts: o arquivo de blocos mora na mesma pasta e não é código.
  const names = readdirSync(path.join(root, 'scripts')).filter((name) => name.endsWith('.ts'))
  registry = new ModuleRegistry(
    names.map((name) => ({
      file: scriptPath(name),
      source: readFileSync(path.join(root, 'scripts', name), 'utf8'),
    })),
  )
})

/** Monta a fase 1 do exemplo do jeito que o editor monta ao mandar jogar. */
function play(input: InputState): { scene: Scene; placed: PlacedEntity[] } {
  const file = readSceneFile(
    JSON.parse(readFileSync(path.join(root, scenePath('fase1')), 'utf8')),
    'cenas/fase1.json',
  )

  const scene = new Scene(input)
  const placed = populateScene(scene, file, {
    assetUrl: (relativePath) => relativePath,
    entityClass: entityClassFrom(registry),
  })

  return { scene, placed }
}

function find(placed: PlacedEntity[], id: string): Entity {
  const found = placed.find((one) => one.id === id)
  if (found === undefined) throw new Error(`o exemplo perdeu a entidade "${id}"`)
  return found.entity
}

describe('os scripts do exemplo compilam', () => {
  test('nenhum problema em nenhum arquivo', () => {
    expect(registry.check()).toEqual([])
  })
})

describe('o herói obedece ao teclado', () => {
  test('parado, fica parado', () => {
    const { scene, placed } = play(new FakeInput())
    const hero = find(placed, 'heroi')
    const started = hero.x

    for (let i = 0; i < 30; i++) scene.update(FIXED_STEP)

    expect(hero.x).toBe(started)
  })

  test('segurando para a direita, anda para a direita', () => {
    const input = new FakeInput()
    const { scene, placed } = play(input)
    const hero = find(placed, 'heroi')
    const started = hero.x

    input.held.add('right')
    for (let i = 0; i < 60; i++) scene.update(FIXED_STEP)

    // 80 pixels por segundo, um segundo de passos fixos.
    expect(hero.x - started).toBeCloseTo(80, 0)
  })

  test('na diagonal não anda mais rápido que reto', () => {
    const straight = new FakeInput()
    const diagonal = new FakeInput()

    const first = play(straight)
    const second = play(diagonal)

    straight.held.add('right')
    diagonal.held.add('right')
    diagonal.held.add('down')

    for (let i = 0; i < 60; i++) {
      first.scene.update(FIXED_STEP)
      second.scene.update(FIXED_STEP)
    }

    const straightX = find(first.placed, 'heroi').x
    const diagonalX = find(second.placed, 'heroi').x
    expect(diagonalX).toBeLessThan(straightX)
  })

  test('a parede do mapa segura o herói', () => {
    const input = new FakeInput()
    const { scene, placed } = play(input)
    const hero = find(placed, 'heroi')

    input.held.add('up')
    for (let i = 0; i < 120; i++) scene.update(FIXED_STEP)

    // A primeira linha do mapa é parede; sem colisão o herói sairia do mundo.
    expect(hero.y).toBeGreaterThan(16)
  })
})

describe('a moeda some quando o herói encosta', () => {
  test('encostar destrói a moeda, e só ela', () => {
    const { scene, placed } = play(new FakeInput())
    const hero = find(placed, 'heroi')
    const coin = find(placed, 'moeda-1')

    hero.x = coin.x
    hero.y = coin.y
    scene.update(FIXED_STEP)

    expect(coin.alive).toBe(false)
    expect(find(placed, 'moeda-2').alive).toBe(true)
    expect(scene.entities).not.toContain(coin)
  })

  test('longe do herói, a moeda continua lá', () => {
    const { scene, placed } = play(new FakeInput())

    for (let i = 0; i < 60; i++) scene.update(FIXED_STEP)

    expect(find(placed, 'moeda-1').alive).toBe(true)
  })

  test('a placa, que não tem script, não reage a nada', () => {
    const { scene, placed } = play(new FakeInput())
    const hero = find(placed, 'heroi')
    const sign = find(placed, 'placa')

    hero.x = sign.x
    hero.y = sign.y
    scene.update(FIXED_STEP)

    expect(sign.alive).toBe(true)
  })
})

describe('a moeda do exemplo é montada em blocos', () => {
  test('o Moeda.ts é exatamente o que as peças geram, e por isso os blocos mandam nele', () => {
    const json = readFileSync(path.join(root, 'scripts', 'Moeda.blocos.json'), 'utf8')
    const source = readFileSync(path.join(root, 'scripts', 'Moeda.ts'), 'utf8')

    // Se alguém editar o Moeda.ts à mão no repositório, o exemplo deixa de mostrar os
    // blocos escrevendo o código, e é este teste que avisa.
    expect(ownershipOf(json, 'Moeda', source)).toBe('blocks')
  })
})
