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
    <section className="flex flex-col gap-2 rounded border border-neutral-800 bg-neutral-900 p-3">
      <h2 className="text-sm font-semibold text-neutral-200">Assets</h2>

      {assets.length === 0 ? (
        <p className="text-xs text-neutral-500">A pasta assets/ está vazia.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {assets.map((name) => (
            <li key={name} className="flex flex-col items-center gap-1">
              <div className="flex h-12 w-full items-center justify-center rounded border border-neutral-800 bg-neutral-950">
                {isImage(name) && assetUrl !== null ? (
                  // eslint-disable-next-line @next/next/no-img-element -- asset local do projeto, sem otimização do Next
                  <img
                    src={assetUrl(assetPath(name))}
                    alt={name}
                    className="max-h-10 max-w-full"
                    style={{ imageRendering: 'pixelated' }}
                  />
                ) : (
                  <span className="text-xs text-neutral-600">arquivo</span>
                )}
              </div>
              <span className="w-full truncate text-center text-[11px] text-neutral-400">
                {name}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
