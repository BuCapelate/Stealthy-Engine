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
    <section className="flex flex-col gap-1 rounded border border-neutral-800 bg-neutral-900 p-3">
      <h2 className="text-sm font-semibold text-neutral-200">Cena</h2>

      <ul className="flex max-h-40 flex-col overflow-y-auto">
        {ids.map((id, i) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => select(id)}
              className={`w-full truncate rounded px-2 py-1 text-left text-xs ${
                id === selectedId
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'text-neutral-400 hover:bg-neutral-800'
              }`}
            >
              {names[i]}
              {hidden[i] && <span className="text-neutral-600"> · invisível</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
