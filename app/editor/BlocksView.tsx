'use client'

import { useEffect, useRef, useState } from 'react'

import { blocksPathFor } from '@/app/project/format'
import { codeFromBlocks, ownershipOf } from '@/blocks'
import { loadBlockly, openWorkspace } from './blockly'
import { useEditor } from './store'

import type * as Blockly from 'blockly'
import type { Ownership } from '@/blocks'

/**
 * A aba de blocos: montar o script arrastando peças.
 *
 * Mão única. Cada mexida nas peças reescreve o `.ts` do script, e é esse arquivo que
 * roda. Se alguém editar o `.ts` à mão, as peças param de escrever nele — e ficam onde
 * estão, sem ser apagadas. Quem decide isso é `ownershipOf`, que tem teste próprio.
 *
 * O painel é remontado pela chave sempre que o script ou o projeto mudam, e é por isso
 * que o que se decide ao abrir pode ser estado inicial, e não reação a nada.
 */

type Status = 'loading' | 'ready' | 'failed'

/** O nome da classe que um script vira: `scripts/Heroi.ts` vira `Heroi`. */
function nameOf(script: string): string {
  const file = script.slice(script.lastIndexOf('/') + 1)
  return file.endsWith('.ts') ? file.slice(0, -'.ts'.length) : file
}

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

/** O aviso que aparece quando as peças não estão escrevendo no script. */
const NOTICES: Record<Exclude<Ownership, 'blocks'>, string> = {
  hand: 'Este script foi editado à mão, então os blocos pararam de escrever nele. Você pode continuar montando: nada aqui é apagado.',
  unknown:
    'As peças estão incompletas, então não dá para saber se o código foi editado à mão. Por segurança os blocos não escrevem até você confirmar.',
}

/** O que se decide uma vez, ao abrir: qual script, quem manda nele e o que falta montar. */
function opening(): { script: string | null; ownership: Ownership; problem: string | null } {
  const state = useEditor.getState()
  const script = state.openScript
  const saved = script === null ? undefined : state.blocks[script]

  if (script === null || saved === undefined) {
    return { script, ownership: 'blocks', problem: null }
  }

  const name = nameOf(script)
  const first = codeFromBlocks(saved, name)

  return {
    script,
    // Na mesma sessão o `.ts` só muda por aqui: editá-lo à mão exige sair desta aba, e
    // voltar remonta o painel, que decide de novo.
    ownership: ownershipOf(
      saved,
      name,
      state.scripts[script] ?? '',
      state.blocksWritten[script],
    ),
    problem: 'problem' in first ? first.problem : null,
  }
}

export function BlocksView() {
  const host = useRef<HTMLDivElement>(null)
  const [start] = useState(opening)

  /** As peças escrevem no `.ts`? Começa pelo que se decidiu ao abrir. */
  const isWritingScript = useRef(start.ownership === 'blocks')

  const hasBlocks = useEditor(
    (state) => start.script !== null && state.blocks[start.script] !== undefined,
  )

  const [status, setStatus] = useState<Status>('loading')
  const [problem, setProblem] = useState(start.problem)
  const [ownership, setOwnership] = useState(start.ownership)

  useEffect(() => {
    const div = host.current
    const script = start.script
    if (div === null || script === null) return

    const saved = useEditor.getState().blocks[script]
    if (saved === undefined) return

    const name = nameOf(script)
    let cancelled = false
    let live: Blockly.WorkspaceSvg | null = null

    const build = async () => {
      const blockly = await loadBlockly()
      if (cancelled) return

      live = openWorkspace(blockly, div)

      // Borda: o arquivo pode ter peça que esta versão não conhece. O Blockly avisa em
      // inglês e sem dizer onde, então a frase é nossa e o detalhe dele vai junto.
      try {
        blockly.serialization.workspaces.load(JSON.parse(saved) as object, live)
      } catch (failure) {
        throw new Error(
          `Os blocos de ${blocksPathFor(script)} não abriram: o arquivo está corrompido ou tem peça desconhecida. (${messageOf(failure)})`,
        )
      }

      // Os eventos de criar as peças do load chegam depois, fora desta função, e
      // gravariam a montagem recém-aberta como edição: comparar é o que os separa.
      let lastSerialized = JSON.stringify(blockly.serialization.workspaces.save(live), null, 2)
      useEditor.getState().blocksOpened(script, lastSerialized)

      live.addChangeListener((event: Blockly.Events.Abstract) => {
        // Clique e rolagem não mudam o script; só o que mexe nas peças conta.
        if (event.isUiEvent || live === null) return

        const text = JSON.stringify(blockly.serialization.workspaces.save(live), null, 2)
        if (text === lastSerialized) return
        lastSerialized = text

        const editor = useEditor.getState()
        editor.editBlocks(script, text)

        const result = codeFromBlocks(text, name)
        setProblem('problem' in result ? result.problem : null)

        if ('code' in result && isWritingScript.current) {
          editor.writeFromBlocks(script, result.code)
        }
      })

      setStatus('ready')
    }

    build().catch((failure: unknown) => {
      if (cancelled) return
      useEditor.getState().log('erro', messageOf(failure))
      setStatus('failed')
    })

    return () => {
      cancelled = true
      live?.dispose()
      live = null
    }
  }, [start])

  /** Manda as peças voltarem a escrever o script, jogando fora a edição à mão. */
  const reconnect = () => {
    const script = start.script
    if (script === null) return

    const editor = useEditor.getState()
    const saved = editor.blocks[script]
    if (saved === undefined) return

    const result = codeFromBlocks(saved, nameOf(script))
    if ('problem' in result) return

    const warning =
      'Os blocos vão reescrever o código deste script. Se ele foi editado à mão, essa edição se perde.'
    if (!window.confirm(warning)) return

    editor.writeFromBlocks(script, result.code)
    isWritingScript.current = true
    setOwnership('blocks')
  }

  if (start.script === null) {
    return (
      <p className="rounded border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
        Este projeto ainda não tem script. Os blocos aparecem aqui quando um script tem um
        arquivo <code>.blocos.json</code> ao lado dele.
      </p>
    )
  }

  if (!hasBlocks) {
    return (
      <p className="rounded border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
        Este script foi escrito à mão, e não tem blocos. Os blocos aparecem aqui quando o script
        tem um arquivo <code>.blocos.json</code> ao lado dele.
      </p>
    )
  }

  return (
    <section className="flex min-h-96 flex-col gap-2">
      {ownership !== 'blocks' && (
        <p className="flex items-center justify-between gap-3 rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          <span>{NOTICES[ownership]}</span>
          <button
            type="button"
            onClick={reconnect}
            // Com a montagem incompleta não há código para escrever, então nem oferece.
            disabled={problem !== null}
            className="shrink-0 rounded bg-amber-500/20 px-2 py-1 text-amber-100 hover:bg-amber-500/30 disabled:opacity-40"
          >
            Voltar a usar os blocos
          </button>
        </p>
      )}

      {problem !== null && (
        <p className="rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-300">
          As peças ainda não geram código: {problem}
        </p>
      )}

      {status === 'failed' ? (
        <p className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          Os blocos não carregaram. O console abaixo diz o motivo.
        </p>
      ) : (
        <div
          ref={host}
          className="min-h-96 flex-1 overflow-hidden rounded border border-neutral-800"
        />
      )}
    </section>
  )
}
