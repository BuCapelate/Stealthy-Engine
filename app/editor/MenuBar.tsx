'use client'

import { useState } from 'react'

import { runCommand } from './actions'
import { menus } from './commands'

import type { ActionHooks } from './actions'
import type { MenuState } from './commands'

/** A barra de menu. Só desenha o que `menus` devolve e chama as ações; a regra está em `commands.ts`. */
export function MenuBar({ state, hooks }: { state: MenuState; hooks: ActionHooks }) {
  const [openMenu, setOpenMenu] = useState<string | null>(null)

  return (
    <nav className="relative flex items-center gap-1" aria-label="Menu">
      {openMenu !== null && (
        <button
          type="button"
          aria-label="Fechar menu"
          tabIndex={-1}
          onClick={() => setOpenMenu(null)}
          className="fixed inset-0 z-10 cursor-default"
        />
      )}

      {menus(state).map((menu) => (
        <div key={menu.id} className="relative z-20">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={openMenu === menu.id}
            onClick={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
            className={`rounded px-3 py-1 text-sm ${openMenu === menu.id ? 'bg-neutral-700 text-neutral-100' : 'text-neutral-300 hover:bg-neutral-800'}`}
          >
            {menu.label}
          </button>

          {openMenu === menu.id && (
            <ul
              role="menu"
              className="absolute left-0 top-full mt-1 flex min-w-48 flex-col rounded border border-neutral-800 bg-neutral-900 py-1 shadow-lg"
            >
              {menu.commands.map((command) => (
                <li key={command.id} role="none">
                  <button
                    type="button"
                    role={command.checked === undefined ? 'menuitem' : 'menuitemradio'}
                    aria-checked={command.checked}
                    disabled={command.disabled}
                    title={command.title}
                    onClick={() => {
                      setOpenMenu(null)
                      runCommand(command.id, state.playing, hooks)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-neutral-200 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <span className="w-3 text-emerald-400">{command.checked ? '•' : ''}</span>
                    {command.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </nav>
  )
}
