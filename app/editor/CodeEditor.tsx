'use client'

import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'

import { loadMonaco, teachEngine, uriFor } from './monaco'
import { unsavedScripts, useEditor } from './store'

import type * as Monaco from 'monaco-editor'
import type { MonacoApi } from './monaco'

/**
 * O editor de código do projeto, com o Monaco por baixo.
 *
 * Cada script vira um modelo do Monaco, e é assim que um arquivo enxerga o outro:
 * o `import './Heroi'` do usuário completa porque os dois estão registrados como
 * arquivos do mesmo projeto. O `stealthy` vem das declarações da engine.
 */

type Status = 'loading' | 'ready' | 'failed'

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : String(problem)
}

/** O caminho do projeto que um modelo do Monaco representa. */
function fileOf(model: Monaco.editor.ITextModel): string {
  return model.uri.path.replace(/^\//, '')
}

export function CodeEditor() {
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
  const api = useRef<MonacoApi | null>(null)

  /** Os modelos que este painel criou. Só estes ele pode destruir. */
  const ownModels = useRef<Monaco.editor.ITextModel[]>([])

  const generation = useEditor((state) => state.generation)
  const openScript = useEditor((state) => state.openScript)
  const files = useEditor(useShallow((state) => Object.keys(state.scripts)))
  const unsaved = useEditor(useShallow((state) => unsavedScripts(state)))

  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    let cancelled = false
    const div = host.current
    if (div === null) return

    const build = async () => {
      const monaco = await loadMonaco()
      await teachEngine(monaco)
      if (cancelled) return

      api.current = monaco
      const state = useEditor.getState()

      // Um modelo por arquivo, e não só pelo aberto: sem os outros na memória do
      // Monaco, um import entre arquivos do projeto apareceria como erro.
      for (const [file, source] of Object.entries(state.scripts)) {
        const uri = uriFor(monaco, file)
        const existing = monaco.editor.getModel(uri)

        if (existing === null) {
          ownModels.current.push(monaco.editor.createModel(source, 'typescript', uri))
          continue
        }

        // Sobrou de uma montagem anterior: alinhar o texto, ou o painel mostraria
        // uma coisa e o Jogar rodaria outra.
        if (existing.getValue() !== source) existing.setValue(source)
      }

      const start = state.openScript
      const created = monaco.editor.create(div, {
        model: start === null ? null : monaco.editor.getModel(uriFor(monaco, start)),
        theme: 'vs-dark',
        // O painel muda de tamanho com a janela, e o Monaco não descobre sozinho.
        automaticLayout: true,
        minimap: { enabled: false },
        fontSize: 13,
        tabSize: 2,
        scrollBeyondLastLine: false,
      })

      created.onDidChangeModelContent(() => {
        const model = created.getModel()
        if (model === null) return
        useEditor.getState().editScript(fileOf(model), model.getValue())
      })

      editor.current = created
      setStatus('ready')
    }

    build().catch((problem: unknown) => {
      if (cancelled) return
      useEditor.getState().log('erro', messageOf(problem))
      setStatus('failed')
    })

    return () => {
      cancelled = true

      editor.current?.dispose()
      editor.current = null

      // Os modelos são globais do Monaco: deixá-los para trás faria o próximo
      // projeto aberto herdar os arquivos do anterior. Só os nossos, porém: varrer
      // tudo apagaria o que outra parte do editor tivesse posto lá.
      for (const model of ownModels.current) model.dispose()
      ownModels.current = []
      api.current = null
    }
  }, [generation])

  // Trocar de arquivo é trocar o modelo, e não recriar o editor: assim o desfazer
  // de cada arquivo continua lá quando você volta para ele.
  useEffect(() => {
    const monaco = api.current
    const created = editor.current
    if (monaco === null || created === null || openScript === null) return

    const model = monaco.editor.getModel(uriFor(monaco, openScript))
    if (model !== null && created.getModel() !== model) created.setModel(model)
  }, [openScript, status])

  if (files.length === 0) {
    return (
      <p className="rounded border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-400">
        Este projeto não tem script ainda. Crie um arquivo em <code>scripts/</code> e aponte a
        entidade para ele pelo campo <code>script</code>.
      </p>
    )
  }

  return (
    <section className="flex min-h-96 flex-col rounded border border-neutral-800 bg-neutral-900">
      <div className="flex flex-wrap items-center gap-1 border-b border-neutral-800 p-2">
        {files.map((file) => (
          <button
            key={file}
            type="button"
            onClick={() => useEditor.getState().openScriptFile(file)}
            className={`rounded px-2 py-1 text-xs ${
              file === openScript
                ? 'bg-neutral-700 text-neutral-100'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            {file.replace(/^scripts\//, '')}
            {unsaved.includes(file) && <span className="text-amber-400"> •</span>}
          </button>
        ))}
      </div>

      {status === 'failed' ? (
        <p className="p-3 text-sm text-red-300">
          O editor de código não carregou. O console abaixo diz o motivo.
        </p>
      ) : (
        <div ref={host} className="min-h-96 flex-1" />
      )}
    </section>
  )
}
