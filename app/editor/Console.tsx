'use client'

import { useEditor } from './store'

/** As mensagens do editor. Erro de formato do projeto cai aqui, em pt-BR. */
export function Console() {
  const messages = useEditor((state) => state.messages)
  const clearMessages = useEditor((state) => state.clearMessages)

  return (
    <section className="flex min-h-24 flex-col gap-2 px-3 py-2">
      <header className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">Console</h2>
        <button
          type="button"
          onClick={clearMessages}
          disabled={messages.length === 0}
          className="text-xs text-text-muted hover:text-text disabled:opacity-40"
        >
          Limpar
        </button>
      </header>

      {messages.length === 0 ? (
        <p className="text-xs text-text-muted">Nada por enquanto.</p>
      ) : (
        <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto font-mono text-xs">
          {messages.map((message) => (
            <li
              key={message.id}
              className={message.kind === 'erro' ? 'text-danger' : 'text-text'}
            >
              {message.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
