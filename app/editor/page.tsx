'use client'

import { useCallback, useState } from 'react'

import { Entity } from '@/engine'
import { GameCanvas } from '@/app/state'
import { FOLDERS, scenePath } from '@/app/project/format'
import { ProjectGame } from '@/app/project/load'
import { openProject } from '@/app/project/open'
import { saveScene } from '@/app/project/save'
import { projectStore } from '@/app/project/store'

import { AssetPanel } from './AssetPanel'
import { Console } from './Console'
import { Inspector } from './Inspector'
import { PreviewWalker } from './PreviewWalker'
import { SceneTree } from './SceneTree'
import { SceneView } from './SceneView'
import { useEditor } from './store'

type Mode = 'edit' | 'preview'

const BUTTON =
  'rounded px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40'

function describe(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

export default function EditorPage() {
  const [mode, setMode] = useState<Mode>('edit')
  const [busy, setBusy] = useState(false)

  const project = useEditor((state) => state.project)
  const root = useEditor((state) => state.root)
  const dirty = useEditor((state) => state.dirty)
  const generation = useEditor((state) => state.generation)

  const open = async () => {
    const editor = useEditor.getState()

    // Trocar de projeto joga fora o que não foi gravado, então quem decide é o usuário.
    const warning = 'Há mudanças não salvas. Abrir outro projeto mesmo assim?'
    if (editor.dirty && !window.confirm(warning)) return

    setBusy(true)
    try {
      const store = projectStore()
      const chosen = await store.pick()
      if (chosen === null) return

      const opened = await openProject(store, chosen)
      editor.opened(opened, await store.list(FOLDERS.assets))
      editor.log('info', `Projeto "${opened.project.name}" aberto em ${opened.root}.`)
      setMode('edit')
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
            <button
              type="button"
              onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}
              className={`${BUTTON} bg-neutral-800 text-neutral-100 hover:bg-neutral-700`}
            >
              {mode === 'edit' ? 'Prévia' : 'Voltar a editar'}
            </button>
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
            {mode === 'edit' ? <SceneView /> : <Preview key={generation} />}
            <Console />
          </div>

          <div className="flex flex-col gap-4">
            {mode === 'preview' && (
              <p className="rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                A prévia é um retrato de quando você entrou nela. Editar aqui muda o arquivo, mas
                não o que está rodando: volte a editar e entre de novo para ver.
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

/** O jogo rodando de verdade. Ainda sem script do usuário: isso é a rodada 3. */
function Preview() {
  const scene = useEditor((state) => state.scene)
  const project = useEditor((state) => state.project)
  const assetUrl = useEditor((state) => state.assetUrl)

  const create = useCallback(
    (canvas: HTMLCanvasElement) => {
      // A guarda de render abaixo já garante os três; isto é o que o tipo pede.
      if (scene === null || project === null || assetUrl === null) {
        throw new Error('A prévia só existe com um projeto aberto.')
      }

      const game = new ProjectGame(canvas, project, scene, { assetUrl })

      // Temporário, sai na rodada 3: dá movimento a quem a câmera segue, para
      // dar para conferir mapa, colisão e câmera com o que veio do disco.
      const followed = game.camera.following
      if (followed instanceof Entity) game.scene.add(new PreviewWalker(followed))

      return game
    },
    [scene, project, assetUrl],
  )

  if (scene === null || project === null || assetUrl === null) return null

  return (
    // A tela do jogo tem o tamanho que o projeto pediu, e pode ser maior que a coluna:
    // rolar é melhor que encolher, porque encolher borraria a arte em pixel.
    <div className="flex max-w-full flex-col items-center gap-2 overflow-auto">
      <GameCanvas
        create={create}
        width={project.width}
        height={project.height}
        scale={project.scale}
      />
      <p className="text-xs text-neutral-500">
        WASD ou setas movem quem a câmera segue. Clique no canvas antes de usar o teclado.
      </p>
    </div>
  )
}
