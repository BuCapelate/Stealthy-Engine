'use client'

import { useShallow } from 'zustand/react/shallow'

import { useEditor } from './store'

/**
 * A lista de quem está na cena. Existe porque nem tudo dá para clicar no desenho:
 * entidade invisível, ou uma em cima da outra, só se seleciona por aqui.
 */
export function SceneTree() {
  // Três listas de valores simples, e não a lista de entidades: a identidade das
  // entidades muda a cada pixel de arrasto, e a lista não mostra posição nenhuma.
  const ids = useEditor(useShallow((state) => (state.scene?.entities ?? []).map((e) => e.id)))
  const names = useEditor(useShallow((state) => (state.scene?.entities ?? []).map((e) => e.name)))
  const hidden = useEditor(
    useShallow((state) => (state.scene?.entities ?? []).map((e) => e.visible === false)),
  )

  const selectedId = useEditor((state) => state.selectedId)
  const select = useEditor((state) => state.select)

  if (ids.length === 0) return null

  return (
    <section className="flex flex-col gap-1 py-2">
      <h2 className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">
        Cena
      </h2>

      <ul className="flex max-h-40 flex-col overflow-y-auto">
        {ids.map((id, i) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => select(id)}
              aria-current={id === selectedId ? 'true' : undefined}
              className={`w-full truncate border-l-2 px-3 py-1 text-left text-xs ${
                id === selectedId
                  ? 'border-accent bg-accent/10 text-text'
                  : 'border-transparent text-text-muted hover:bg-pane-raised'
              }`}
            >
              {names[i]}
              {hidden[i] && <span className="text-text-muted"> · invisível</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
