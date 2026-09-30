'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { Game } from '@/engine'
import { GameCanvas } from '@/app/state'
import { describeProblem, loadCompiler } from '@/app/project/compile'
import { ModuleRegistry, SCRIPT_ORIGIN } from '@/app/project/ModuleRegistry'
import { ProjectGame, soundsFrom } from '@/app/project/load'
import { entityClassFrom } from '@/app/project/scripts'
import { useEditor } from './store'

import type { EntityClassFor } from '@/app/project/load'

/**
 * O jogo do usuário rodando dentro do editor, com o script dele de verdade.
 *
 * Erro de script é tratado como borda: o console do editor recebe a mensagem em
 * pt-BR com o arquivo, e a tela fica vazia em vez de a página inteira cair. Quem
 * está aprendendo precisa da frase, não de um retângulo branco.
 *
 * Roda o que está na tela: cena e scripts saem da memória do editor, salvos ou não.
 * É o laço curto de mudar uma linha, apertar Jogar e ver o efeito.
 */

type Status = 'compiling' | 'running' | 'failed'

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

/**
 * A frase do erro que estourou durante a partida. Quando ele vem de um script, o `sourceURL`
 * que o registro escreve dá o **arquivo**. A linha vem junto, mas é a do JavaScript gerado,
 * deslocada pelo que o `new Function` acrescenta em volta — o mapa embutido só é aplicado pelo
 * DevTools ao exibir, nunca ao `stack`. Por isso ela não é prometida a quem usa a engine.
 */
function describeCrash(file: string | undefined, line: number, problem: unknown): string {
  const message = messageOf(problem)
  if (file === undefined || !file.startsWith(SCRIPT_ORIGIN)) return message

  return `${file.slice(SCRIPT_ORIGIN.length)}, linha ${line}: ${message}`
}

export function Play() {
  const project = useEditor((state) => state.project)
  const scene = useEditor((state) => state.scene)
  const assetUrl = useEditor((state) => state.assetUrl)

  const [status, setStatus] = useState<Status>('compiling')
  const [paused, setPaused] = useState(false)
  const [entityClass, setEntityClass] = useState<EntityClassFor | null>(null)

  const running = useRef<Game | null>(null)

  // Compila tudo antes de montar a tela: um erro de sintaxe aparece de uma vez,
  // e não uma entidade por vez, conforme a cena vai sendo montada.
  useEffect(() => {
    let cancelled = false
    const editor = useEditor.getState()

    const prepare = async () => {
      await loadCompiler()
      if (cancelled) return

      const sources = Object.entries(useEditor.getState().scripts).map(([file, source]) => ({
        file,
        source,
      }))
      const registry = new ModuleRegistry(sources)

      const problems = registry.check()
      if (problems.length > 0) {
        for (const problem of problems) editor.log('erro', describeProblem(problem))
        setStatus('failed')
        return
      }

      // Guardada dentro de outra função: um estado que É uma função seria chamado
      // pelo React como atualizador, em vez de guardado.
      const maker = entityClassFrom(registry)
      setEntityClass(() => maker)
      setStatus('running')
    }

    prepare().catch((problem: unknown) => {
      if (cancelled) return
      editor.log('erro', messageOf(problem))
      setStatus('failed')
    })

    return () => {
      cancelled = true
    }
  }, [])

  // Registrado uma vez, com refs e getState em vez de valor capturado do render: o
  // jogo que create() monta vive fora do React, e este callback precisa continuar
  // válido mesmo que o componente tenha renderizado de novo desde então.
  const reportError = useCallback((text: string) => {
    useEditor.getState().log('erro', text)
    running.current?.stop()
    setStatus('failed')
  }, [])

  // Erro de dentro de um quadro chega pelo onError do jogo, ligado em create() abaixo.
  // Este ouvinte de window cobre o que acontece fora do quadro: o carregamento, um
  // await de script, um handler de HTML. Tudo é registrado, mesmo vindo de fora do
  // script: um jogo travado calado é pior que uma mensagem a mais no console.
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      reportError(describeCrash(event.filename, event.lineno, event.error ?? event.message))
    }

    // Um `await` que rejeita dentro de um script não vira ErrorEvent, e sumiria.
    const onRejection = (event: PromiseRejectionEvent) => {
      reportError(messageOf(event.reason))
    }

    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)

    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
      running.current = null
    }
  }, [reportError])

  const create = useCallback(
    (canvas: HTMLCanvasElement) => {
      const editor = useEditor.getState()

      if (project === null || scene === null || assetUrl === null || entityClass === null) {
        throw new Error('O jogo só roda com um projeto aberto.')
      }

      try {
        const sounds = soundsFrom(editor.assets, assetUrl)
        const game = new ProjectGame(canvas, project, scene, {
          assetUrl,
          entityClass,
          sounds,
          // A mesma frase do jogo exportado: o `place` da engine é fragmento em minúsculas.
          onError: (place, error) => reportError(`Houve um erro ${place}: ${messageOf(error)}`),
        })
        running.current = game
        return game
      } catch (problem) {
        // Devolve um jogo vazio de propósito: a tela fica preta, o console explica,
        // e o editor continua de pé em vez de sumir com a árvore do React.
        editor.log('erro', messageOf(problem))
        setStatus('failed')

        return new Game({ canvas, width: project.width, height: project.height })
      }
    },
    [project, scene, assetUrl, entityClass, reportError],
  )

  const togglePause = () => {
    const game = running.current
    if (game === null) return

    if (paused) game.resume()
    else game.pause()
    setPaused(!paused)
  }

  // Os três, e não só o projeto: create precisa dos três, e um throw lá dentro
  // acontece no efeito do GameCanvas, onde ninguém pega e a árvore cai.
  if (project === null || scene === null || assetUrl === null) return null

  if (status === 'compiling') {
    return <p className="text-sm text-neutral-400">Compilando os scripts do projeto…</p>
  }

  if (status === 'failed') {
    return (
      <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
        O jogo não rodou. O console abaixo diz o que aconteceu.
      </p>
    )
  }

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

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePause}
          className="rounded bg-neutral-800 px-3 py-1 text-xs text-neutral-100 hover:bg-neutral-700"
        >
          {paused ? 'Continuar' : 'Pausar'}
        </button>

        <p className="text-xs text-neutral-500">
          Clique no jogo antes de usar o teclado. As teclas vêm do projeto.json.
        </p>
      </div>
    </div>
  )
}
