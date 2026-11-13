import { FOLDERS, blocksPathFor, scenePath } from '@/app/project/format'
import { openProject } from '@/app/project/open'
import { saveScene } from '@/app/project/save'
import { readBlockSources, readScriptSources } from '@/app/project/scripts'
import { projectStore } from '@/app/project/store'

import { exportFailure, exportMessages } from './exportResult'
import { unsavedBlocks, unsavedParts, unsavedScripts, useEditor } from './store'

import type { StoreKind } from '@/app/project/store'

import type { CommandId } from './commands'

export type Tab = 'scene' | 'code' | 'blocks'

/** O que as ações precisam do componente: o estado local dele, que não vive no store. */
export interface ActionHooks {
  setBusy(busy: boolean): void
  setTab(tab: Tab): void
  setPlaying(playing: boolean): void
  setExporting(exporting: boolean): void
  /** Inverte Pausar/Continuar; o dono do estado é a página, e quem congela o jogo é o `Play`. */
  togglePaused(): void
}

/** Tudo de que a regra de `disabled` depende; quem monta é o componente. */
export interface ActionInputs {
  busy: boolean
  dirty: boolean
  playing: boolean
  exporting: boolean
  hasProject: boolean
  storeKind: StoreKind
}

export interface Availability {
  disabled: boolean
  /** Por que o botão está cinza, quando dá para dizer; vira o `title` dele. */
  reason?: string
}

export interface ActionAvailability {
  open: Availability
  save: Availability
  play: Availability
  export: Availability
  close: Availability
  tabs: Availability
}

/**
 * A regra de `disabled` de cada ação, num lugar só para menu e barra de ferramentas não
 * divergirem. Fica pura de propósito: é a parte que decide, e a que os testes seguram.
 */
export function actionAvailability(inputs: ActionInputs): ActionAvailability {
  const { busy, dirty, playing, exporting, hasProject, storeKind } = inputs

  return {
    open: { disabled: busy },
    save: { disabled: busy || !dirty },
    play: { disabled: exporting },
    export: {
      disabled: busy || playing || !hasProject || storeKind !== 'electron',
      reason: playing ? 'Pare o jogo para exportar.' : undefined,
    },
    close: { disabled: busy || !hasProject },
    tabs: { disabled: playing },
  }
}

function describe(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

export async function openProjectAction(hooks: ActionHooks): Promise<void> {
  const editor = useEditor.getState()

  // Trocar de projeto joga fora o que não foi gravado, então quem decide é o usuário.
  const parts = unsavedParts(editor)
  const warning = `Há mudanças não salvas em ${parts.join(', ')}. Abrir outro projeto mesmo assim?`

  if (parts.length > 0 && !window.confirm(warning)) return

  hooks.setBusy(true)
  try {
    const store = projectStore()
    const chosen = await store.pick()
    if (chosen === null) return

    const opened = await openProject(store, chosen)
    const [assets, scripts, blocks] = await Promise.all([
      store.list(FOLDERS.assets),
      readScriptSources(store),
      readBlockSources(store),
    ])

    editor.opened(opened, assets, scripts, blocks)
    editor.log('info', `Projeto "${opened.project.name}" aberto em ${opened.root}.`)
    hooks.setTab('scene')
    hooks.setPlaying(false)
  } catch (problem) {
    // O projeto que já estava aberto continua aberto: falhar ao ler outro arquivo
    // não pode fechar, e muito menos descartar, o trabalho em andamento.
    editor.log('erro', describe(problem))
  } finally {
    hooks.setBusy(false)
  }
}

/** Fecha o projeto e volta ao editor sem nada aberto; com trabalho não salvo, pergunta antes. */
export function closeProjectAction(hooks: Pick<ActionHooks, 'setTab' | 'setPlaying'>): void {
  const editor = useEditor.getState()
  if (editor.project === null) return

  // Fechar joga fora o que não foi gravado, então quem decide é o usuário.
  const parts = unsavedParts(editor)
  const warning = `Há mudanças não salvas em ${parts.join(', ')}. Fechar o projeto mesmo assim?`

  if (parts.length > 0 && !window.confirm(warning)) return

  const name = editor.project.name
  editor.closed()
  editor.log('info', `Projeto "${name}" fechado.`)
  hooks.setTab('scene')
  hooks.setPlaying(false)
}

export async function saveProjectAction(hooks: Pick<ActionHooks, 'setBusy'>): Promise<void> {
  const editor = useEditor.getState()
  const written = editor.scene
  if (written === null || editor.sceneName === null) return

  hooks.setBusy(true)
  try {
    const store = projectStore()

    const waiting = unsavedScripts(editor)

    for (const file of waiting) {
      // O texto é lido antes da gravação e marcado depois dela, um arquivo por vez:
      // falhar no terceiro não pode deixar os dois primeiros parecendo não salvos.
      const source = editor.scripts[file]
      await store.writeFile(file, source)
      editor.scriptsSaved({ [file]: source })
    }

    if (waiting.length > 0) editor.log('info', `Gravado: ${waiting.join(', ')}.`)

    // Os blocos são indexados pelo script; o arquivo gravado é o .blocos.json dele.
    const assembled = unsavedBlocks(editor)

    for (const script of assembled) {
      const json = editor.blocks[script]
      await store.writeFile(blocksPathFor(script), json)
      editor.blocksSaved({ [script]: json })
    }

    if (assembled.length > 0) {
      editor.log('info', `Gravado: ${assembled.map(blocksPathFor).join(', ')}.`)
    }

    const text = await saveScene(store, editor.sceneName, written, editor.rawScene)
    editor.saved(text, written)
    editor.log('info', `Gravado em ${scenePath(editor.sceneName)}.`)

    if (store.kind === 'memory') {
      editor.log(
        'info',
        'No navegador isto vive só enquanto a aba estiver aberta. Gravar em disco de verdade é no aplicativo.',
      )
    }
  } catch (problem) {
    editor.log('erro', describe(problem))
  } finally {
    hooks.setBusy(false)
  }
}

export async function exportGameAction(
  hooks: Pick<ActionHooks, 'setBusy' | 'setExporting'>,
): Promise<void> {
  const editor = useEditor.getState()
  const bridge = window.stealthy
  if (bridge === undefined) {
    editor.log('info', 'Exportar o jogo é no aplicativo: o navegador não tem o que fazer aqui.')
    return
  }

  // A pasta é montada do que está em disco: a pergunta vem antes de gastar os segundos da montagem.
  const parts = unsavedParts(editor)
  const warning = `Há mudanças não salvas em ${parts.join(', ')}. A pasta exportada terá o que está gravado em disco, sem elas. Exportar mesmo assim?`

  if (parts.length > 0 && !window.confirm(warning)) return

  // O rótulo muda antes da chamada, e sem esperar quadro de propósito: sem foco o navegador
  // não entrega nenhum, e o fluxo que esperasse por pintura deixaria `busy` preso com
  // trabalho só na memória. O seletor de pasta abre depois do `invoke` e espera o usuário,
  // então o rótulo já está pintado muito antes de a montagem ocupar o processo principal.
  hooks.setBusy(true)
  hooks.setExporting(true)
  const stopProgress = bridge.project.onPackageProgress((line) => editor.log('info', line))
  try {
    const outcome = await bridge.project.export()
    for (const message of exportMessages(outcome)) {
      editor.log(message.kind, message.text)
    }
  } catch (problem) {
    // O canal levanta, em vez de devolver `problems`, quando não há projeto, quando a
    // montagem não carrega ou para, e quando já há um pedido em voo.
    editor.log('erro', exportFailure(problem))
  } finally {
    stopProgress()
    hooks.setBusy(false)
    hooks.setExporting(false)
  }
}

/** O que cada comando de menu ou de barra faz; os dois desenham, e é este quem executa. */
export function runCommand(id: CommandId, playing: boolean, hooks: ActionHooks): void {
  const perform: Record<CommandId, () => void> = {
    open: () => void openProjectAction(hooks),
    save: () => void saveProjectAction(hooks),
    export: () => void exportGameAction(hooks),
    close: () => closeProjectAction(hooks),
    play: () => hooks.setPlaying(!playing),
    pause: () => hooks.togglePaused(),
    'tab-scene': () => hooks.setTab('scene'),
    'tab-code': () => hooks.setTab('code'),
    'tab-blocks': () => hooks.setTab('blocks'),
    'clear-console': () => useEditor.getState().clearMessages(),
  }

  perform[id]()
}
