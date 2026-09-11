import { beforeEach, describe, expect, test } from 'vitest'

import { unsavedScripts, useEditor } from './store'

import type { ProjectFile, SceneFile } from '@/app/project/format'
import type { OpenProject } from '@/app/project/open'

/**
 * O store do editor decide quando o projeto está sujo, e é isso que separa
 * "o usuário perdeu o trabalho" de "o usuário salvou". Por isso tem teste.
 */

const project = (): ProjectFile => ({
  format: 1,
  name: 'Jogo',
  width: 320,
  height: 240,
  scale: 3,
  keys: {},
  scenes: ['fase1'],
  startScene: 'fase1',
})

const scene = (): SceneFile => ({
  format: 1,
  name: 'Fase 1',
  tileMap: null,
  entities: [
    { id: 'p1', name: 'Jogador', x: 10, y: 10 },
    { id: 'p2', name: 'Inimigo', x: 40, y: 10 },
  ],
})

function opened(): OpenProject {
  return {
    root: '/projeto',
    project: project(),
    sceneName: 'fase1',
    scene: scene(),
    rawScene: { format: 1, name: 'Fase 1', entities: [] },
    assetUrl: (path) => path,
  }
}

beforeEach(() => {
  useEditor.getState().closed()
  useEditor.setState({ messages: [] })
  useEditor.getState().opened(opened(), [], [])
})

describe('abrir', () => {
  test('começa limpo, com a primeira entidade selecionada', () => {
    const state = useEditor.getState()

    expect(state.dirty).toBe(false)
    expect(state.selectedId).toBe('p1')
    expect(state.scene?.entities).toHaveLength(2)
  })

  test('cada abertura sobe a geração, para a cena ser remontada do zero', () => {
    const before = useEditor.getState().generation
    useEditor.getState().opened(opened(), [], [])

    expect(useEditor.getState().generation).toBe(before + 1)
  })
})

describe('editar', () => {
  test('muda quem foi tocado e marca o projeto como não salvo', () => {
    useEditor.getState().edit('p1', { x: 99 })
    const entities = useEditor.getState().scene?.entities ?? []

    expect(entities[0].x).toBe(99)
    expect(useEditor.getState().dirty).toBe(true)
  })

  test('preserva o objeto de quem não foi tocado, e é assim que a cena sincroniza pouco', () => {
    const before = useEditor.getState().scene?.entities ?? []
    useEditor.getState().edit('p1', { x: 99 })
    const after = useEditor.getState().scene?.entities ?? []

    expect(after[1]).toBe(before[1])
    expect(after[0]).not.toBe(before[0])
  })
})

describe('salvar', () => {
  test('gravar o que está na tela limpa o não salvo', () => {
    useEditor.getState().edit('p1', { x: 99 })

    const written = useEditor.getState().scene
    if (written === null) throw new Error('esperava uma cena aberta')

    useEditor.getState().saved('{"format":1}', written)

    expect(useEditor.getState().dirty).toBe(false)
    expect(useEditor.getState().rawScene).toEqual({ format: 1 })
  })

  test('edição feita durante a gravação continua marcada como não salva', () => {
    useEditor.getState().edit('p1', { x: 99 })

    // O que foi serializado é a cena deste instante; a gravação é assíncrona.
    const written = useEditor.getState().scene
    if (written === null) throw new Error('esperava uma cena aberta')

    // Enquanto o disco respondia, o usuário arrastou outra entidade.
    useEditor.getState().edit('p2', { y: 50 })
    useEditor.getState().saved('{"format":1}', written)

    // Limpar aqui desabilitaria o botão Salvar com a última edição só na memória.
    expect(useEditor.getState().dirty).toBe(true)
  })
})

describe('console', () => {
  test('guarda as mensagens na ordem em que chegaram', () => {
    useEditor.getState().log('info', 'primeira')
    useEditor.getState().log('erro', 'segunda')

    const messages = useEditor.getState().messages
    expect(messages.map((message) => message.text)).toEqual(['primeira', 'segunda'])
    expect(messages[1].kind).toBe('erro')
  })

  test('sessão longa não faz a lista crescer sem fim', () => {
    for (let i = 0; i < 260; i++) useEditor.getState().log('info', `linha ${i}`)

    const messages = useEditor.getState().messages
    expect(messages.length).toBeLessThanOrEqual(200)
    expect(messages[messages.length - 1].text).toBe('linha 259')
  })

  test('limpar esvazia', () => {
    useEditor.getState().log('info', 'oi')
    useEditor.getState().clearMessages()

    expect(useEditor.getState().messages).toEqual([])
  })
})

describe('fechar', () => {
  test('não deixa projeto nem sujeira para trás', () => {
    useEditor.getState().edit('p1', { x: 99 })
    useEditor.getState().closed()

    const state = useEditor.getState()
    expect(state.scene).toBeNull()
    expect(state.project).toBeNull()
    expect(state.dirty).toBe(false)
  })
})

describe('scripts', () => {
  const withScripts = () => {
    useEditor.getState().closed()
    useEditor
      .getState()
      .opened(opened(), [], [{ file: 'scripts/Heroi.ts', source: 'export default 1' }])
  }

  test('abrir traz o texto de cada script e deixa o primeiro na tela', () => {
    withScripts()
    const state = useEditor.getState()

    expect(state.scripts['scripts/Heroi.ts']).toBe('export default 1')
    expect(state.openScript).toBe('scripts/Heroi.ts')
    expect(unsavedScripts(state)).toEqual([])
  })

  test('digitar marca o arquivo como não salvo', () => {
    withScripts()
    useEditor.getState().editScript('scripts/Heroi.ts', 'export default 2')

    expect(unsavedScripts(useEditor.getState())).toEqual(['scripts/Heroi.ts'])
  })

  test('gravar o texto que foi para o disco limpa a marca', () => {
    withScripts()
    useEditor.getState().editScript('scripts/Heroi.ts', 'export default 2')
    useEditor.getState().scriptsSaved({ 'scripts/Heroi.ts': 'export default 2' })

    expect(unsavedScripts(useEditor.getState())).toEqual([])
  })

  test('tecla digitada durante a gravação continua não salva', () => {
    withScripts()
    useEditor.getState().editScript('scripts/Heroi.ts', 'export default 2')

    // O que foi serializado é o texto deste instante; gravar é assíncrono.
    const written = useEditor.getState().scripts['scripts/Heroi.ts']

    // Enquanto o disco respondia, o usuário digitou mais.
    useEditor.getState().editScript('scripts/Heroi.ts', 'export default 3')
    useEditor.getState().scriptsSaved({ 'scripts/Heroi.ts': written })

    expect(unsavedScripts(useEditor.getState())).toEqual(['scripts/Heroi.ts'])
  })

  test('fechar não deixa script do projeto anterior', () => {
    withScripts()
    useEditor.getState().closed()

    const state = useEditor.getState()
    expect(state.scripts).toEqual({})
    expect(state.openScript).toBeNull()
  })
})
