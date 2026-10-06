'use client'

import { useState } from 'react'

import { FOLDERS, blocksPathFor, scenePath } from '@/app/project/format'
import { openProject } from '@/app/project/open'
import { saveScene } from '@/app/project/save'
import { readBlockSources, readScriptSources } from '@/app/project/scripts'
import { projectStore } from '@/app/project/store'

import { AssetPanel } from './AssetPanel'
import { BlocksView } from './BlocksView'
import { CodeEditor } from './CodeEditor'
import { Console } from './Console'
import { exportFailure, exportMessages } from './exportResult'
import { Inspector } from './Inspector'
import { Play } from './Play'
import { SceneTree } from './SceneTree'
import { SceneView } from './SceneView'
import { unsavedBlocks, unsavedParts, unsavedScripts, useEditor } from './store'

type Tab = 'scene' | 'code' | 'blocks'

const BUTTON =
  'rounded px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40'

const TAB = 'rounded px-3 py-1 text-sm'

function TabButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean
  disabled: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${TAB} ${active ? 'bg-neutral-700 text-neutral-100' : 'text-neutral-400 hover:text-neutral-200'} disabled:opacity-40`}
    >
      {children}
    </button>
  )
}

function describe(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

export default function EditorPage() {
  const [tab, setTab] = useState<Tab>('scene')
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)

  const project = useEditor((state) => state.project)
  const root = useEditor((state) => state.root)
  const sceneDirty = useEditor((state) => state.dirty)
  const scriptsDirty = useEditor((state) => unsavedScripts(state).length)
  const blocksDirty = useEditor((state) => unsavedBlocks(state).length)
  const generation = useEditor((state) => state.generation)
  const openScript = useEditor((state) => state.openScript)

  const dirty = sceneDirty || scriptsDirty > 0 || blocksDirty > 0

  const open = async () => {
    const editor = useEditor.getState()

    // Trocar de projeto joga fora o que não foi gravado, então quem decide é o usuário.
    const parts = unsavedParts(editor)
    const warning = `Há mudanças não salvas em ${parts.join(', ')}. Abrir outro projeto mesmo assim?`

    if (parts.length > 0 && !window.confirm(warning)) return

    setBusy(true)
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
      setTab('scene')
      setPlaying(false)
    } catch (problem) {
      // O projeto que já estava aberto continua aberto: falhar ao ler outro arquivo
      // não pode fechar, e muito menos descartar, o trabalho em andamento.
      editor.log('erro', describe(problem))
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    const editor = useEditor.getState()
    const written = editor.scene
    if (written === null || editor.sceneName === null) return

    setBusy(true)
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
      setBusy(false)
    }
  }

  const exportGame = async () => {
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
    setBusy(true)
    setExporting(true)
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
      setBusy(false)
      setExporting(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col gap-4 bg-neutral-950 p-6 text-neutral-100">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Editor</h1>
          <p className="text-sm text-neutral-400">
            {project === null ? 'Nenhum projeto aberto.' : `${project.name} · ${root}`}
            {dirty && <span className="text-amber-400"> · não salvo</span>}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {project !== null && (
            <>
              <div className="flex items-center gap-1 rounded bg-neutral-900 p-1">
                <TabButton
                  active={tab === 'scene'}
                  disabled={playing}
                  onClick={() => setTab('scene')}
                >
                  Cena
                </TabButton>
                <TabButton active={tab === 'code'} disabled={playing} onClick={() => setTab('code')}>
                  Código
                </TabButton>
                <TabButton
                  active={tab === 'blocks'}
                  disabled={playing}
                  onClick={() => setTab('blocks')}
                >
                  Blocos
                </TabButton>
              </div>

              <button
                type="button"
                onClick={() => setPlaying(!playing)}
                disabled={exporting}
                className={`${BUTTON} bg-neutral-800 text-neutral-100 hover:bg-neutral-700`}
              >
                {playing ? 'Parar' : 'Jogar'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={save}
            disabled={busy || !dirty}
            className={`${BUTTON} bg-neutral-800 text-neutral-100 hover:bg-neutral-700`}
          >
            Salvar
          </button>

          <button
            type="button"
            onClick={exportGame}
            disabled={busy || playing || project === null || projectStore().kind !== 'electron'}
            title={playing ? 'Pare o jogo para exportar.' : undefined}
            className={`${BUTTON} bg-neutral-800 text-neutral-100 hover:bg-neutral-700`}
          >
            {exporting ? 'Exportando…' : 'Exportar'}
          </button>

          <button
            type="button"
            onClick={open}
            disabled={busy}
            className={`${BUTTON} bg-emerald-500 text-neutral-950 hover:bg-emerald-400`}
          >
            Abrir projeto
          </button>
        </div>
      </header>

      {project === null ? (
        <Console />
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            {playing ? (
              <Play key={generation} />
            ) : tab === 'scene' ? (
              <SceneView />
            ) : tab === 'code' ? (
              <CodeEditor />
            ) : (
              // A chave remonta o painel ao trocar de script ou de projeto: quem manda no
              // script é decidido ao abrir, e precisa ser decidido de novo.
              <BlocksView key={`${generation}:${openScript ?? ''}`} />
            )}
            <Console />
          </div>

          <div className="flex flex-col gap-4">
            {playing && (
              <p className="rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                O jogo é um retrato de quando você mandou jogar. Editar aqui muda o arquivo, mas
                não a partida em andamento: pare e jogue de novo para ver.
              </p>
            )}
            <SceneTree />
            <Inspector />
            <AssetPanel />
          </div>
        </div>
      )}
    </main>
  )
}
