'use client'

import { useCallback, useState } from 'react'

import { Entity } from '@/engine'

import { GameCanvas } from '@/app/state'
import { ProjectGame } from '@/app/project/load'
import { openProject } from '@/app/project/open'
import { projectStore } from '@/app/project/store'
import { PreviewWalker } from './PreviewWalker'

import type { OpenProject } from '@/app/project/open'

export default function EditorPage() {
  const [opened, setOpened] = useState<OpenProject | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)

  // Conta as aberturas: reabrir a MESMA pasta depois de editar o JSON tem que remontar o
  // jogo, e a raiz sozinha não muda, então ela não serve como chave.
  const [generation, setGeneration] = useState(0)

  const openPicked = async () => {
    setOpening(true)
    setFailure(null)
    try {
      const store = projectStore()
      const root = await store.pick()
      if (root === null) return
      setOpened(await openProject(store, root))
      setGeneration((current) => current + 1)
    } catch (problem) {
      setOpened(null)
      setFailure(problem instanceof Error ? problem.message : String(problem))
    } finally {
      setOpening(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-neutral-950 p-8 text-neutral-100">
      <header className="flex w-full max-w-4xl items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Editor</h1>
          <p className="text-sm text-neutral-400">
            {opened === null ? 'Nenhum projeto aberto.' : `${opened.project.name} · ${opened.root}`}
          </p>
        </div>

        <button
          type="button"
          onClick={openPicked}
          disabled={opening}
          className="rounded bg-emerald-500 px-4 py-2 font-medium text-neutral-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          {opening ? 'Abrindo…' : 'Abrir projeto'}
        </button>
      </header>

      {failure !== null && (
        <p className="w-full max-w-4xl rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-sm text-red-300">
          {failure}
        </p>
      )}

      {/* A chave força um jogo novo a cada abertura; sem ela o anterior fica na tela. */}
      {opened !== null && <Preview key={`${opened.root}#${generation}`} opened={opened} />}
    </main>
  )
}

/** Monta o jogo do projeto aberto. Ainda sem script do usuário: isso é a rodada 3. */
function Preview({ opened }: { opened: OpenProject }) {
  const create = useCallback(
    (canvas: HTMLCanvasElement) => {
      const game = new ProjectGame(canvas, opened.project, opened.scene, {
        assetUrl: opened.assetUrl,
      })

      // Temporário, sai na rodada 3: dá movimento a quem a câmera segue, para
      // dar para conferir mapa, colisão e câmera com o que veio do disco.
      const followed = game.camera.following
      if (followed instanceof Entity) game.scene.add(new PreviewWalker(followed))

      return game
    },
    [opened],
  )

  return (
    <>
      <GameCanvas
        create={create}
        width={opened.project.width}
        height={opened.project.height}
        scale={opened.project.scale}
      />

      <p className="max-w-xl text-center text-sm text-neutral-400">
        Cena <strong>{opened.scene.name}</strong>, com {opened.scene.entities.length} entidades.
        WASD ou setas movem quem a câmera segue. Isso é uma prévia: comportamento de verdade vem
        do script da entidade, que passa a rodar na rodada 3.
      </p>
    </>
  )
}
