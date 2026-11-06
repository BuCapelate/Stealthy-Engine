'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

import { projectStore } from '@/app/project/store'

import { AssetPanel } from './AssetPanel'
import { BlocksView } from './BlocksView'
import { CodeEditor } from './CodeEditor'
import { Console } from './Console'
import { Inspector } from './Inspector'
import { MenuBar } from './MenuBar'
import { createPauseWatch } from './pauseWatch'
import { Play } from './Play'
import { SceneTree } from './SceneTree'
import { SceneView } from './SceneView'
import { unsavedBlocks, unsavedScripts, useEditor } from './store'
import { EditorTabs, Toolbar } from './Toolbar'
import { exitGuard, warnsOnUnload } from './unsavedGuard'

import type { ActionHooks, Tab } from './actions'
import type { MenuState } from './commands'

// No servidor não existe partida de que ler a pausa; até o jogo aparecer, vale a intenção
// do clique. É função fixa para a hidratação não divergir do que o servidor pintou.
const NO_GAME = (): boolean | null => null

export default function EditorPage() {
  const [tab, setTab] = useState<Tab>('scene')
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)

  // A ponte com a pausa do jogo nasce uma vez e vive enquanto a página viver: quem a liga à
  // partida é o `Play`, e remontar a prévia não pode criar outra.
  const [pauseWatch] = useState(createPauseWatch)

  // A pausa de verdade é a do jogo, que muda sem passar pelo botão: a troca de cena solta o
  // laço por dentro, e o script chama game.pause() quando quer. Vem pelo subscribe do próprio
  // jogo, e só o quadro em que ela mudou chega até aqui. Sem partida, é `null`, e aí quem
  // responde é a intenção do clique.
  const livePaused = useSyncExternalStore(pauseWatch.subscribe, pauseWatch.read, NO_GAME)
  const pausedNow = livePaused ?? paused

  const project = useEditor((state) => state.project)
  const root = useEditor((state) => state.root)
  const sceneDirty = useEditor((state) => state.dirty)
  const scriptsDirty = useEditor((state) => unsavedScripts(state).length)
  const blocksDirty = useEditor((state) => unsavedBlocks(state).length)
  const generation = useEditor((state) => state.generation)
  const openScript = useEditor((state) => state.openScript)
  const messageCount = useEditor((state) => state.messages.length)

  const dirty = sceneDirty || scriptsDirty > 0 || blocksDirty > 0

  // Fechar a janela é a saída que não passa por botão nosso, e sem isto ela descartava a
  // edição calada. O ouvinte entra uma vez e lê o store no momento do evento, em vez de
  // depender de `dirty`: assinar de novo a cada tecla digitada no script seria trocar
  // ouvinte dezenas de vezes por frase escrita. Quem decide se este ouvinte entra é o
  // `warnsOnUnload`, e lá está dito por que no aplicativo ele fica de fora.
  useEffect(() => {
    if (!warnsOnUnload(window.stealthy !== undefined)) return

    const confirmExit = (event: BeforeUnloadEvent) => {
      const guard = exitGuard(useEditor.getState())
      if (!guard.blocked) return

      event.preventDefault()
      // O navegador mostra a frase dele, não a nossa; mas sem atribuir `returnValue` o
      // Chrome não abre pergunta nenhuma. A frase fica para quem pode mostrá-la.
      event.returnValue = guard.warning
    }

    window.addEventListener('beforeunload', confirmExit)
    return () => window.removeEventListener('beforeunload', confirmExit)
  }, [])

  // Começar ou parar uma partida devolve a intenção para "rodando", e é feito aqui, no mesmo
  // evento, em vez de num efeito que corrigiria o estado depois. Estável porque o `Play` a
  // recebe como alça do `quit()`, e alça que troca de identidade a cada render reinscreve o
  // jogo sem motivo.
  const changePlaying = useCallback((value: boolean) => {
    setPlaying(value)
    setPaused(false)
  }, [])

  // O jogo chamou quit(): a partida acabou, e a prévia sai da tela. Sem isto a barra
  // continuava oferecendo Parar e Pausar para um laço que já tinha parado.
  const quitPlaying = useCallback(() => changePlaying(false), [changePlaying])

  // `paused` é só a intenção do clique, e serve enquanto não há partida de que ler — entre o
  // Jogar e o primeiro quadro, por exemplo. Quem congela o jogo é o `apply`, e o lado do
  // pedido sai do estado de verdade: entre dois cliques, o script ou uma troca de cena podem
  // ter mexido na pausa, e aí inverter o clique anterior pediria o que já está valendo.
  const hooks: ActionHooks = {
    setBusy,
    setTab,
    setPlaying: changePlaying,
    setExporting,
    togglePaused: () => {
      const next = !pausedNow
      setPaused(next)
      pauseWatch.apply(next)
    },
  }

  const menuState: MenuState = {
    busy,
    dirty,
    playing,
    exporting,
    hasProject: project !== null,
    storeKind: projectStore().kind,
    tab,
    paused: playing && pausedNow,
    messageCount,
  }

  return (
    <main className="flex min-h-screen flex-col bg-app-bg text-text">
      <h1 className="sr-only">Editor</h1>
      <header className="flex items-center justify-between gap-4 border-b border-pane-border bg-pane px-3 py-1">
        <MenuBar state={menuState} hooks={hooks} />

        <p className="flex min-w-0 items-center gap-2 text-xs text-text-muted">
          <span className="truncate" title={project === null ? undefined : `${project.name} · ${root}`}>
            {project === null ? 'Nenhum projeto aberto' : `${project.name} · ${root}`}
          </span>
          {dirty && (
            <>
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
              <span className="shrink-0 text-xs text-warning">não salvo</span>
            </>
          )}
        </p>
      </header>

      <div className="border-b border-pane-border bg-pane px-3 py-2">
        <Toolbar state={menuState} hooks={hooks} />
      </div>

      {project === null ? (
        <>
          <div className="border-b border-pane-border bg-pane px-3 py-1">
            <EditorTabs state={menuState} hooks={hooks} />
          </div>
          <Console />
        </>
      ) : (
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[1fr_20rem]">
          <div className="flex min-w-0 flex-col border-pane-border lg:border-r">
            <div className="border-b border-pane-border bg-pane px-3 py-1">
              <EditorTabs state={menuState} hooks={hooks} />
            </div>
            <div
              className={`flex min-h-0 min-w-0 flex-1 flex-col ${!playing && tab !== 'scene' ? '*:flex-1' : ''}`}
            >
              {playing ? (
                <Play key={generation} paused={paused} watch={pauseWatch} onQuit={quitPlaying} />
              ) : tab === 'scene' ? (
                <SceneView />
              ) : tab === 'code' ? (
                <CodeEditor />
              ) : (
                // A chave remonta o painel ao trocar de script ou de projeto: quem manda no
                // script é decidido ao abrir, e precisa ser decidido de novo.
                <BlocksView key={`${generation}:${openScript ?? ''}`} />
              )}
            </div>
            <div className="h-44 shrink-0 overflow-auto">
              <Console />
            </div>
          </div>

          <div className="flex flex-col divide-y divide-pane-border">
            {playing && (
              <p className="rounded border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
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
