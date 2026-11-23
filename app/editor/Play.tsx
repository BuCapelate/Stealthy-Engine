'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { Game } from '@/engine'
import { GameCanvas } from '@/app/state'
import { describeProblem, loadCompiler } from '@/app/project/compile'
import { ModuleRegistry, SCRIPT_ORIGIN } from '@/app/project/ModuleRegistry'
import { ProjectGame, soundsFrom } from '@/app/project/load'
import { readScenes } from '@/app/project/open'
import { entityClassFrom } from '@/app/project/scripts'
import { projectStore } from '@/app/project/store'
import { useEditor } from './store'

import type { SceneFile } from '@/app/project/format'
import type { EntityClassFor } from '@/app/project/load'
import type { PauseWatch } from './pauseWatch'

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

type Status = 'compiling' | 'running' | 'failed' | 'quit'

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

/** O que o `Play` recebe de quem desenha a barra de ferramentas. */
interface PlayProps {
  /** A pausa que o último clique pediu. Quem manda na partida é `game.isPaused`. */
  paused: boolean
  /** Por onde a barra lê a pausa de verdade e aplica o clique; a partida vive aqui dentro. */
  watch: PauseWatch
  /** O jogo chamou `quit()`: quem hospeda a prévia encerra a partida. */
  onQuit?: () => void
}

export function Play({ paused, watch, onQuit }: PlayProps) {
  const project = useEditor((state) => state.project)
  const scene = useEditor((state) => state.scene)
  const assetUrl = useEditor((state) => state.assetUrl)

  const [status, setStatus] = useState<Status>('compiling')
  const [entityClass, setEntityClass] = useState<EntityClassFor | null>(null)
  const [scenes, setScenes] = useState<Record<string, SceneFile>>({})

  const running = useRef<Game | null>(null)

  // Compila tudo antes de montar a tela: um erro de sintaxe aparece de uma vez,
  // e não uma entidade por vez, conforme a cena vai sendo montada.
  useEffect(() => {
    let cancelled = false
    const editor = useEditor.getState()

    const prepare = async () => {
      await loadCompiler()
      if (cancelled) return

      const opened = useEditor.getState()
      if (opened.project === null || opened.sceneName === null || opened.scene === null) {
        throw new Error('O jogo só roda com um projeto aberto.')
      }

      // As outras cenas do projeto vêm do disco agora, antes do primeiro quadro: o
      // carregador que a engine chama em goToScene é síncrono, e lá não dá para esperar
      // leitura. A da tela entra por cima, com o que ainda não foi gravado.
      const loaded = await readScenes(projectStore(), opened.project, {
        [opened.sceneName]: opened.scene,
      })
      if (cancelled) return
      setScenes(loaded)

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
  // Soltar a ponte da pausa é parte de encerrar: um jogo parado não desenha mais quadro
  // nenhum, e a barra leria para sempre a pausa em que ele morreu.
  const reportError = useCallback(
    (text: string) => {
      useEditor.getState().log('erro', text)
      running.current?.stop()
      watch.attach(null)
      setStatus('failed')
    },
    [watch],
  )

  // O quit() do script é o jogo pedindo para encerrar. Na prévia não há janela para fechar,
  // então o laço para aqui e o console diz por quê: sem isto o canvas ficava congelado na
  // última imagem, calado, e a barra continuava oferecendo Parar e Pausar.
  const reportQuit = useCallback(() => {
    useEditor.getState().log('info', 'O jogo chamou quit(): a prévia parou.')
    running.current?.stop()
    watch.attach(null)
    setStatus('quit')
    onQuit?.()
  }, [onQuit, watch])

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
          scenes,
          // A mesma frase do jogo exportado: o `place` da engine é fragmento em minúsculas.
          onError: (place, error) => reportError(`Houve um erro ${place}: ${messageOf(error)}`),
          onQuit: reportQuit,
        })
        running.current = game
        // A barra passa a ler a pausa deste jogo, em vez de supor a do último clique: a
        // troca de cena despausa por dentro e o script chama pause() quando quer.
        watch.attach(game)
        return game
      } catch (problem) {
        // Devolve um jogo vazio de propósito: a tela fica preta, o console explica,
        // e o editor continua de pé em vez de sumir com a árvore do React.
        editor.log('erro', messageOf(problem))
        setStatus('failed')

        return new Game({ canvas, width: project.width, height: project.height })
      }
    },
    [project, scene, scenes, assetUrl, entityClass, reportError, reportQuit, watch],
  )

  // A partida acabou de sair da tela, por desmonte ou por remontagem: a barra não pode
  // continuar lendo a pausa de um jogo que já parou. Só limpeza, de propósito — quem liga
  // é o `create`, no quadro em que o jogo nasce.
  useEffect(() => {
    return () => watch.attach(null)
  }, [watch])

  // A intenção do clique chega aqui e é aplicada ao jogo. Roda na partida que acabou de
  // nascer, porque o efeito do GameCanvas é de filho e corre antes deste; depois disso, só
  // quando o clique muda de lado. Jogo que já encerrou não volta a andar: despausar um laço
  // parado não faria nada visível, e fingiria que a partida continua.
  useEffect(() => {
    if (status !== 'running') return

    watch.apply(paused)
  }, [paused, status, watch])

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

  if (status === 'quit') {
    return (
      <p className="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-neutral-300">
        O jogo pediu para encerrar e a prévia parou. Clique em Jogar para começar outra partida.
      </p>
    )
  }

  return (
    // A tela do jogo tem o tamanho que o projeto pediu, e pode ser maior que a coluna:
    // rolar é melhor que encolher, porque encolher borraria a arte em pixel.
    <div className="flex max-w-full flex-col gap-2 overflow-auto">
      <div className="mx-auto">
        <GameCanvas
          create={create}
          width={project.width}
          height={project.height}
          scale={project.scale}
        />
      </div>

      <p className="mx-auto text-xs text-neutral-500">
        Clique no jogo antes de usar o teclado. As teclas vêm do projeto.json. Pausar e Continuar
        ficam na barra de ferramentas.
      </p>
    </div>
  )
}
