'use client'

import { assetPath } from '@/app/project/format'
import { useEditor } from './store'

const IMAGES = ['.png', '.jpg', '.jpeg', '.gif', '.webp']

function isImage(name: string): boolean {
  const lowered = name.toLowerCase()
  return IMAGES.some((extension) => lowered.endsWith(extension))
}

/** O que existe em `assets/`. Imagem aparece como miniatura; o resto, como nome. */
export function AssetPanel() {
  const assets = useEditor((state) => state.assets)
  const assetUrl = useEditor((state) => state.assetUrl)

  return (
    <section className="flex flex-col gap-2 px-3 py-2">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">Assets</h2>

      {assets.length === 0 ? (
        <p className="text-xs text-text-muted">A pasta assets/ está vazia.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {assets.map((name) => (
            <li key={name} className="flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded border border-field-border bg-field">
                {isImage(name) && assetUrl !== null ? (
                  // eslint-disable-next-line @next/next/no-img-element -- asset local do projeto, sem otimização do Next
                  <img
                    src={assetUrl(assetPath(name))}
                    alt={name}
                    className="max-h-7 max-w-7"
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : (
                  <span className="text-[10px] text-text-muted">
                    {(name.split('.').pop() ?? '').slice(0, 4).toUpperCase()}
                  </span>
                )}
              </div>
              <span className="min-w-0 flex-1 truncate text-xs text-text">{name}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
