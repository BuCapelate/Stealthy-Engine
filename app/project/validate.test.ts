import { GAME_ID, MAX_ID } from '@/electron/game-app-id.cjs'
import { describe, expect, test } from 'vitest'

import { FORMAT_VERSION } from './format'
import { ProjectFormatError, readProjectFile, readSceneFile } from './validate'

const manifest = () => ({
  format: FORMAT_VERSION,
  name: 'Meu Jogo',
  width: 320,
  height: 240,
  scale: 3,
  keys: { left: ['KeyA'], right: ['KeyD'] },
  scenes: ['fase1'],
  startScene: 'fase1',
})

const scene = () => ({
  format: FORMAT_VERSION,
  name: 'Fase 1',
  tileMap: {
    tileSize: 16,
    legend: { '#': 1, '.': 0 },
    rows: ['####', '#..#', '####'],
    colors: ['#2b2f3a'],
  },
  entities: [{ id: 'p1', name: 'Jogador', x: 24, y: 24 }],
})

/** Roda o leitor e devolve a mensagem do erro, para o teste conferir o que o usuário lê. */
function errorFrom(read: () => unknown): string {
  try {
    read()
  } catch (error) {
    if (error instanceof ProjectFormatError) return error.message
    throw error
  }
  throw new Error('esperava um ProjectFormatError, e nada foi lançado')
}

describe('projeto.json', () => {
  test('aceita um manifesto correto', () => {
    const read = readProjectFile(manifest())
    expect(read.name).toBe('Meu Jogo')
    expect(read.keys.left).toEqual(['KeyA'])
  })

  test('recusa formato mais novo que o da engine, e diz o que fazer', () => {
    const message = errorFrom(() => readProjectFile({ ...manifest(), format: FORMAT_VERSION + 1 }))
    expect(message).toContain('projeto.format')
    expect(message).toContain('Atualize a Stealthy Engine')
  })

  test('recusa formato zero ou negativo', () => {
    expect(errorFrom(() => readProjectFile({ ...manifest(), format: 0 }))).toContain('projeto.format')
    expect(errorFrom(() => readProjectFile({ ...manifest(), format: -3 }))).toContain('projeto.format')
  })

  test('recusa cena inicial que não está na lista', () => {
    const message = errorFrom(() => readProjectFile({ ...manifest(), startScene: 'fase9' }))
    expect(message).toContain('projeto.startScene')
    expect(message).toContain('fase9')
  })

  test('recusa jogo sem nenhuma cena', () => {
    expect(errorFrom(() => readProjectFile({ ...manifest(), scenes: [] }))).toContain(
      'projeto.scenes',
    )
  })

  test('recusa a mesma cena listada duas vezes', () => {
    const broken = { ...manifest(), scenes: ['fase1', 'fase1'] }
    expect(errorFrom(() => readProjectFile(broken))).toContain('mais de uma vez')
  })

  test('recusa nome de cena que escapa da pasta', () => {
    const broken = { ...manifest(), scenes: ['../../senhas'], startScene: '../../senhas' }
    const message = errorFrom(() => readProjectFile(broken))
    expect(message).toContain('projeto.scenes[0]')
    expect(message).toContain('não serve como nome de arquivo')
  })

  test('recusa largura que não é inteiro positivo', () => {
    expect(errorFrom(() => readProjectFile({ ...manifest(), width: 0 }))).toContain('projeto.width')
    expect(errorFrom(() => readProjectFile({ ...manifest(), width: 12.5 }))).toContain(
      'projeto.width',
    )
  })

  test('aponta a ação exata quando uma tecla não é texto', () => {
    const broken = { ...manifest(), keys: { left: ['KeyA'], right: [42] } }
    expect(errorFrom(() => readProjectFile(broken))).toContain('projeto.keys.right[0]')
  })

  test('aceita a identidade do jogo exportado', () => {
    const read = readProjectFile({ ...manifest(), id: 'meu-jogo-1a2b3c4d' })
    expect(read.id).toBe('meu-jogo-1a2b3c4d')
  })

  test('projeto sem identidade abre, e nenhuma é inventada', () => {
    expect(readProjectFile(manifest()).id).toBeUndefined()
  })

  test('recusa identidade malformada, e diz a forma esperada', () => {
    for (const id of ['meu-jogo', 'meu-jogo-1A2B3C4D', 'meu-jogo-1a2b3c', 'Meu-Jogo-1a2b3c4d']) {
      const message = errorFrom(() => readProjectFile({ ...manifest(), id }))
      expect(message).toContain('projeto.id')
      expect(message).toContain('nome-1a2b3c4d')
    }
  })

  test('recusa identidade que tem a forma certa mas passa do teto', () => {
    const suffix = '-1a2b3c4d'
    const id = 'a'.repeat(MAX_ID + 1 - suffix.length) + suffix

    expect(id).toHaveLength(MAX_ID + 1)
    expect(GAME_ID.test(id)).toBe(true)

    const message = errorFrom(() => readProjectFile({ ...manifest(), id }))
    expect(message).toContain('projeto.id')
    expect(message).toContain('nome-1a2b3c4d')
  })

  test('aceita identidade com exatamente o teto de caracteres', () => {
    const suffix = '-1a2b3c4d'
    const id = 'a'.repeat(MAX_ID - suffix.length) + suffix

    expect(id).toHaveLength(MAX_ID)
    expect(readProjectFile({ ...manifest(), id }).id).toBe(id)
  })

  test('projeto sem ícone abre sem erro, e nenhum é inventado', () => {
    expect(readProjectFile(manifest()).icon).toBeUndefined()
  })

  test('aceita o ícone como nome de arquivo', () => {
    expect(readProjectFile({ ...manifest(), icon: 'icone.png' }).icon).toBe('icone.png')
  })

  test('recusa ícone que escapa da pasta, dizendo o campo', () => {
    for (const icon of ['../../senhas.png', '..\\..\\senhas.png', 'C:\\Windows\\icone.ico', '/etc/icone.png']) {
      const message = errorFrom(() => readProjectFile({ ...manifest(), icon }))
      expect(message).toContain('projeto.icon')
      expect(message).toMatch(/escreva "(senhas\.png|icone\.ico|icone\.png)"/)
    }
  })

  test('ícone com pasta é recusado, e a frase mostra o nome sem a pasta', () => {
    const backslash = String.fromCharCode(92)

    for (const icon of ['assets/heroi.png', ['assets', 'heroi.png'].join(backslash)]) {
      const message = errorFrom(() => readProjectFile({ ...manifest(), icon }))
      expect(message).toContain('projeto.icon')
      expect(message).toContain('escreva "heroi.png"')
      expect(message).not.toContain('escreva "assets')
    }
  })

  test('cena com pasta é recusada no campo certo, sem sugerir um nome que outra regra recusaria', () => {
    const broken = { ...manifest(), scenes: ['cenas/fase1'], startScene: 'cenas/fase1' }
    const message = errorFrom(() => readProjectFile(broken))
    expect(message).toContain('projeto.scenes[0]')
    expect(message).toContain('não serve como nome de arquivo')
    expect(message).not.toContain('escreva')
  })

  test('cena inicial com pasta não sugere um nome que a lista de cenas não tem', () => {
    const message = errorFrom(() =>
      readProjectFile({ ...manifest(), scenes: ['fase1'], startScene: 'pasta/fase2' }),
    )
    expect(message).toContain('projeto.startScene')
    expect(message).not.toContain('escreva')
  })

  test('cena com pasta não sugere um nome que repetiria outra cena da lista', () => {
    const message = errorFrom(() =>
      readProjectFile({ ...manifest(), scenes: ['a/fase1', 'fase1'], startScene: 'fase1' }),
    )
    expect(message).toContain('projeto.scenes[0]')
    expect(message).not.toContain('escreva')
  })

  test('sem separador, ou sem sugestão que sirva, a frase de sempre fica', () => {
    // O último segmento de cada caminho abaixo também é recusado: sugeri-lo trocaria um erro por outro.
    for (const icon of ['a:b.png', 'CON', 'icone.png.', '../../.env', 'assets/NUL', '/', '..']) {
      const message = errorFrom(() => readProjectFile({ ...manifest(), icon }))
      expect(message).toContain('projeto.icon')
      expect(message).toContain('não serve como nome de arquivo')
      expect(message).not.toContain('escreva')
    }
  })

  test('recusa ícone que não é texto, ou é texto vazio', () => {
    expect(errorFrom(() => readProjectFile({ ...manifest(), icon: 7 }))).toContain('projeto.icon')
    expect(errorFrom(() => readProjectFile({ ...manifest(), icon: '' }))).toContain('projeto.icon')
  })

  test('o ícone sobrevive a ler, gravar e reler', () => {
    const written = JSON.stringify(readProjectFile({ ...manifest(), icon: 'icone.png' }))

    expect(readProjectFile(JSON.parse(written)).icon).toBe('icone.png')
  })

  test('a identidade sobrevive a ler, gravar e reler', () => {
    const original = { ...manifest(), id: 'meu-jogo-1a2b3c4d' }
    const written = JSON.stringify(readProjectFile(original))

    expect(readProjectFile(JSON.parse(written)).id).toBe(original.id)
  })

  test('projeto sem identidade continua sem ela depois de gravar e reler', () => {
    const written = JSON.stringify(readProjectFile(manifest()))

    expect(written).not.toContain('"id"')
    expect(readProjectFile(JSON.parse(written)).id).toBeUndefined()
  })

  test('campo que falta dá mensagem diferente de campo errado', () => {
    const missing = { ...manifest() } as Record<string, unknown>
    delete missing.keys
    expect(errorFrom(() => readProjectFile(missing))).toContain('está faltando')

    expect(errorFrom(() => readProjectFile({ ...manifest(), keys: 'nada' }))).toContain(
      'deveria ser um objeto',
    )
  })
})

describe('cena', () => {
  test('aceita uma cena correta', () => {
    const read = readSceneFile(scene())
    expect(read.entities).toHaveLength(1)
    expect(read.tileMap?.rows).toHaveLength(3)
  })

  test('aceita cena sem mapa nenhum', () => {
    expect(readSceneFile({ ...scene(), tileMap: null }).tileMap).toBeNull()
  })

  test('o prefixo do erro diz qual arquivo está quebrado', () => {
    const broken = { ...scene(), entities: [{ id: 'a', name: 'A', x: 'longe', y: 0 }] }
    const message = errorFrom(() => readSceneFile(broken, 'cenas/fase3.json'))
    expect(message).toContain('cenas/fase3.json.entities[0].x')
  })

  test('recusa linha de mapa com largura diferente, e diz qual', () => {
    const broken = scene()
    broken.tileMap.rows = ['####', '#..#', '###']
    const message = errorFrom(() => readSceneFile(broken))
    expect(message).toContain('cena.tileMap.rows[2]')
    expect(message).toContain('3 colunas')
  })

  test('recusa caractere que não está na legenda, e diz qual', () => {
    const broken = scene()
    broken.tileMap.rows = ['####', '#~.#', '####']
    const message = errorFrom(() => readSceneFile(broken))
    expect(message).toContain('cena.tileMap.rows[1]')
    expect(message).toContain('"~"')
  })

  test('recusa valor de tile que não cabe na grade de bytes', () => {
    for (const value of [300, -1, 1.5]) {
      const broken = scene()
      broken.tileMap.legend = { '#': value, '.': 0 }
      expect(errorFrom(() => readSceneFile(broken))).toContain('cena.tileMap.legend.#')
    }
  })

  test('recusa paleta menor que o maior tile da legenda', () => {
    const broken = scene()
    broken.tileMap.legend = { '#': 2, '.': 0 }
    broken.tileMap.rows = ['####', '#..#', '####']
    const message = errorFrom(() => readSceneFile(broken))
    expect(message).toContain('cena.tileMap.colors')
    expect(message).toContain('faltam cores')
  })

  test('recusa dois ids iguais', () => {
    const broken = {
      ...scene(),
      entities: [
        { id: 'p1', name: 'A', x: 0, y: 0 },
        { id: 'p1', name: 'B', x: 0, y: 0 },
      ],
    }
    expect(errorFrom(() => readSceneFile(broken))).toContain('aparece mais de uma vez')
  })

  test('recusa câmera seguindo entidade que não existe', () => {
    const broken = { ...scene(), cameraFollows: 'fantasma' }
    const message = errorFrom(() => readSceneFile(broken))
    expect(message).toContain('cena.cameraFollows')
    expect(message).toContain('fantasma')
  })

  test('recusa forma de colisão desconhecida', () => {
    const broken = {
      ...scene(),
      entities: [{ id: 'p1', name: 'A', x: 0, y: 0, hitbox: { kind: 'triangulo' } }],
    }
    const message = errorFrom(() => readSceneFile(broken))
    expect(message).toContain('cena.entities[0].hitbox.kind')
    expect(message).toContain('use "box" ou "circle"')
  })

  test('recusa animação sem quadro nenhum', () => {
    const broken = {
      ...scene(),
      entities: [{ id: 'p1', name: 'A', x: 0, y: 0, animation: { frames: [] } }],
    }
    expect(errorFrom(() => readSceneFile(broken))).toContain('cena.entities[0].animation.frames')
  })

  test('recusa quadro negativo ou fracionário', () => {
    for (const frame of [-1, 2.5]) {
      const broken = {
        ...scene(),
        entities: [{ id: 'p1', name: 'A', x: 0, y: 0, animation: { frames: [0, frame] } }],
      }
      expect(errorFrom(() => readSceneFile(broken))).toContain('animation.frames[1]')
    }
  })

  test('recusa asset com nome que escapa da pasta', () => {
    const broken = {
      ...scene(),
      entities: [{ id: 'p1', name: 'A', x: 0, y: 0, sprite: { asset: '../../.env' } }],
    }
    expect(errorFrom(() => readSceneFile(broken))).toContain('não serve como nome de arquivo')
  })

  test('aponta a entidade exata quando a posição não é número', () => {
    const broken = {
      ...scene(),
      entities: [
        { id: 'a', name: 'A', x: 0, y: 0 },
        { id: 'b', name: 'B', x: 'longe', y: 0 },
      ],
    }
    expect(errorFrom(() => readSceneFile(broken))).toContain('cena.entities[1].x')
  })
})

describe('visível', () => {
  test('aceita false e o carrega como está', () => {
    const file = readSceneFile({
      ...scene(),
      entities: [{ id: 'p1', name: 'Gatilho', x: 0, y: 0, visible: false }],
    })

    expect(file.entities[0].visible).toBe(false)
  })

  test('ausente fica indefinido, e a engine decide o padrão', () => {
    expect(readSceneFile(scene()).entities[0].visible).toBeUndefined()
  })

  test('texto no lugar de true ou false é recusado, com o caminho do erro', () => {
    const message = errorFrom(() =>
      readSceneFile({
        ...scene(),
        entities: [{ id: 'p1', name: 'Gatilho', x: 0, y: 0, visible: 'sim' }],
      }),
    )

    expect(message).toContain('cena.entities[0].visible')
    expect(message).toContain('true ou false')
  })
})
