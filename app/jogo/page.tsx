'use client'

import { useCallback, useEffect, useState } from 'react'

import { GameCanvas } from '@/app/state'
import { GAME_DATA_FOLDER, GAME_MANIFEST, PROJECT_FILE, scenePath } from '@/app/project/format'
import { ProjectGame, soundsFrom } from '@/app/project/load'
import { ModuleRegistry } from '@/app/project/ModuleRegistry'
import { entityClassFrom } from '@/app/project/scripts'
import { readGameManifest, readProjectFile, readSceneFile } from '@/app/project/validate'

import type { GameManifest, ProjectFile, SceneFile } from '@/app/project/format'
import type { SaveStorage } from '@/engine'

/**
 * O jogo exportado: a mesma montagem do Jogar do editor, a partir de uma pasta de dados
 * que já traz os scripts compilados. Não carrega o compilador, o Monaco nem o editor.
 *
 * Os dados vêm de `/dados`, que a casca do jogo serve do disco. No navegador, para testar,
 * `?dados=/jogo-local` aponta para outra pasta servida pelo Next.
 */

const DEFAULT_DATA = `/${GAME_DATA_FOLDER}`

interface LoadedGame {
  project: ProjectFile
  scene: SceneFile
  /** Todas as cenas do jogo, por nome: é o que a troca de cena procura. */
  scenes: Record<string, SceneFile>
  manifest: GameManifest
  dataUrl: string
}

type State =
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; loaded: LoadedGame }

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

async function fetchJson(dataUrl: string, file: string): Promise<unknown> {
  const response = await fetch(`${dataUrl}/${file}`)
  if (!response.ok) throw new Error(`${file}: não veio no jogo (${response.status}).`)

  try {
    return await response.json()
  } catch {
    throw new Error(`${file}: não é um JSON válido.`)
  }
}

async function loadGame(dataUrl: string): Promise<LoadedGame> {
  const project = readProjectFile(await fetchJson(dataUrl, PROJECT_FILE), PROJECT_FILE)
  const startPath = scenePath(project.startScene)
  const scene = readSceneFile(await fetchJson(dataUrl, startPath), startPath)
  const manifest = readGameManifest(await fetchJson(dataUrl, GAME_MANIFEST))

  // As outras cenas vêm agora, antes do primeiro quadro: o carregador que a engine chama
  // em goToScene é síncrono, e buscar arquivo não é. Nome junto da cena, para não casar
  // por posição de array.
  const others = await Promise.all(
    project.scenes
      .filter((name) => name !== project.startScene)
      .map(async (name) => {
        const path = scenePath(name)
        return { name, file: readSceneFile(await fetchJson(dataUrl, path), path) }
      }),
  )

  const scenes: Record<string, SceneFile> = { [project.startScene]: scene }
  for (const loaded of others) scenes[loaded.name] = loaded.file

  return { project, scene, scenes, manifest, dataUrl }
}

/**
 * Só caminho do mesmo site. `//outro` e `/\outro` o navegador lê como outro endereço, e os
 * scripts de lá rodariam aqui dentro.
 */
const SAME_SITE_PATH = /^\/(?![/\\])/

/** A pasta de dados desta página: a da casca, ou a que o endereço pedir. */
function dataUrlFromAddress(): string {
  const asked = new URLSearchParams(window.location.search).get('dados')
  return asked !== null && SAME_SITE_PATH.test(asked) ? asked.replace(/\/+$/, '') : DEFAULT_DATA
}

/**
 * O save no disco, pela casca do jogo. No navegador não há casca, e o jogo roda com o
 * save só na memória, como no Jogar do editor.
 */
function saveStorage(): SaveStorage | undefined {
  const bridge = window.stealthyGame?.save
  if (bridge === undefined) return undefined

  return {
    read: () => JSON.parse(bridge.read()) as unknown,
    write: (values) => bridge.write(JSON.stringify(values)),
  }
}

export default function JogoPage() {
  const [state, setState] = useState<State>({ status: 'loading' })

  // setState do React já é estável entre renders: o useCallback aqui só evita recriar
  // create() em Running a cada render de JogoPage.
  const fail = useCallback((message: string) => {
    setState({ status: 'failed', message })
  }, [])

  useEffect(() => {
    let cancelled = false

    loadGame(dataUrlFromAddress())
      .then((loaded) => {
        if (cancelled) return
        document.title = loaded.project.name
        setState({ status: 'ready', loaded })
      })
      .catch((problem: unknown) => {
        if (!cancelled) setState({ status: 'failed', message: messageOf(problem) })
      })

    return () => {
      cancelled = true
    }
  }, [])

  // Erro de dentro de um quadro chega pelo onError do jogo, ligado em Running abaixo.
  // Este ouvinte de window cobre o que acontece fora do quadro: o carregamento, um
  // await de script, um handler de HTML. Quem joga vê a frase em vez de uma tela
  // congelada sem explicação.
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      fail(messageOf(event.error ?? event.message))
    }
    const onRejection = (event: PromiseRejectionEvent) => {
      fail(messageOf(event.reason))
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [fail])

  return (
    <main className="flex min-h-screen overflow-auto bg-black text-neutral-100">
      <div className="m-auto">
        {state.status === 'loading' && <p className="text-sm text-neutral-500">Carregando…</p>}

        {state.status === 'failed' && (
          <p className="max-w-lg px-6 text-center text-sm text-red-300">
            O jogo não pôde continuar. {state.message}
          </p>
        )}

        {state.status === 'ready' && <Running loaded={state.loaded} onError={fail} />}
      </div>
    </main>
  )
}

function Running({ loaded, onError }: { loaded: LoadedGame; onError: (message: string) => void }) {
  const { project, scene, scenes, manifest, dataUrl } = loaded

  const create = useCallback(
    (canvas: HTMLCanvasElement) => {
      const registry = ModuleRegistry.fromCompiled(manifest.scripts)
      const assetUrl = (path: string) =>
        `${dataUrl}/${path.split('/').map(encodeURIComponent).join('/')}`

      return new ProjectGame(canvas, project, scene, {
        assetUrl,
        entityClass: entityClassFrom(registry),
        sounds: soundsFrom(manifest.assets, assetUrl),
        scenes,
        save: saveStorage(),
        // O `place` da engine é fragmento em minúsculas ("no passo do jogo"): vira frase
        // aqui, porque quem joga lê isto depois de "O jogo não pôde continuar.".
        onError: (place, error) => onError(`Houve um erro ${place}: ${messageOf(error)}`),
      })
    },
    [project, scene, scenes, manifest, dataUrl, onError],
  )

  return (
    <GameCanvas create={create} width={project.width} height={project.height} scale={project.scale} />
  )
}
