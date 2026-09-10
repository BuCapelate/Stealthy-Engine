'use client'

import { useState } from 'react'

import { DEFAULT_ENTITY_COLOR, DEFAULT_HITBOX_SIZE } from '@/engine'
import { useEditor, useSelected } from './store'

import type { EntityData, ShapeData } from '@/app/project/format'
import type { ReactNode } from 'react'

const FIELD =
  'w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-neutral-100 outline-none focus:border-emerald-500'

/** Raio padrão de um círculo novo: metade da caixa padrão, para o tamanho bater. */
const DEFAULT_RADIUS = DEFAULT_HITBOX_SIZE / 2

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid grid-cols-[6rem_1fr] items-center gap-2">
      <span className="text-xs text-neutral-400">{label}</span>
      {children}
    </label>
  )
}

/**
 * Campo de número que guarda o que está sendo digitado. Sem isso não dá para
 * escrever coordenada negativa: o "-" sozinho não é número, e um campo controlado
 * pelo valor apagaria a tecla no instante seguinte.
 */
function NumberField({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <input
      type="text"
      inputMode="numeric"
      className={FIELD}
      value={draft ?? String(value)}
      onChange={(event) => {
        const text = event.currentTarget.value
        setDraft(text)

        const parsed = Number(text)
        if (text.trim() !== '' && Number.isFinite(parsed)) onChange(parsed)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

/** A forma de colisão, com os campos que o tipo dela pede. */
function ShapeFields({
  shape,
  onChange,
}: {
  shape: ShapeData
  onChange: (shape: ShapeData) => void
}) {
  return (
    <>
      <Row label="Forma">
        <select
          className={FIELD}
          value={shape.kind}
          onChange={(event) =>
            onChange(
              event.currentTarget.value === 'circle'
                ? {
                    kind: 'circle',
                    radius: DEFAULT_RADIUS,
                    offsetX: shape.offsetX,
                    offsetY: shape.offsetY,
                  }
                : {
                    kind: 'box',
                    width: DEFAULT_HITBOX_SIZE,
                    height: DEFAULT_HITBOX_SIZE,
                    offsetX: shape.offsetX,
                    offsetY: shape.offsetY,
                  },
            )
          }
        >
          <option value="box">Retângulo</option>
          <option value="circle">Círculo</option>
        </select>
      </Row>

      {shape.kind === 'box' ? (
        <>
          <Row label="Largura">
            <NumberField value={shape.width} onChange={(width) => onChange({ ...shape, width })} />
          </Row>
          <Row label="Altura">
            <NumberField
              value={shape.height}
              onChange={(height) => onChange({ ...shape, height })}
            />
          </Row>
        </>
      ) : (
        <Row label="Raio">
          <NumberField value={shape.radius} onChange={(radius) => onChange({ ...shape, radius })} />
        </Row>
      )}

      <Row label="Desloca X">
        <NumberField
          value={shape.offsetX ?? 0}
          onChange={(offsetX) => onChange({ ...shape, offsetX })}
        />
      </Row>
      <Row label="Desloca Y">
        <NumberField
          value={shape.offsetY ?? 0}
          onChange={(offsetY) => onChange({ ...shape, offsetY })}
        />
      </Row>
    </>
  )
}

function Fields({ entity }: { entity: EntityData }) {
  const edit = useEditor((state) => state.edit)

  return (
    <div className="flex flex-col gap-2">
      <Row label="Nome">
        <input
          className={FIELD}
          value={entity.name}
          onChange={(event) => edit(entity.id, { name: event.currentTarget.value })}
        />
      </Row>

      <Row label="X">
        <NumberField value={entity.x} onChange={(x) => edit(entity.id, { x })} />
      </Row>
      <Row label="Y">
        <NumberField value={entity.y} onChange={(y) => edit(entity.id, { y })} />
      </Row>

      <Row label="Cor">
        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-7 w-9 rounded border border-neutral-700 bg-neutral-900"
            // Sem cor no arquivo, o balde mostra a mesma que o canvas pinta.
            value={entity.color ?? DEFAULT_ENTITY_COLOR}
            onChange={(event) => edit(entity.id, { color: event.currentTarget.value })}
          />
          <input
            className={FIELD}
            value={entity.color ?? ''}
            placeholder="cor padrão"
            onChange={(event) => {
              const text = event.currentTarget.value
              edit(entity.id, { color: text === '' ? undefined : text })
            }}
          />
        </div>
      </Row>

      <Row label="Visível">
        <input
          type="checkbox"
          className="h-4 w-4 justify-self-start accent-emerald-500"
          checked={entity.visible ?? true}
          onChange={(event) => {
            const marked = event.currentTarget.checked
            // Visível é o padrão: guardar true encheria o arquivo de campo sem informação.
            edit(entity.id, { visible: marked ? undefined : false })
          }}
        />
      </Row>

      <ShapeFields
        shape={
          entity.hitbox ?? {
            kind: 'box',
            width: DEFAULT_HITBOX_SIZE,
            height: DEFAULT_HITBOX_SIZE,
          }
        }
        onChange={(hitbox) => edit(entity.id, { hitbox })}
      />

      <p className="mt-1 text-xs text-neutral-500">
        id <span className="font-mono">{entity.id}</span>
        {entity.sprite !== undefined && ` · sprite ${entity.sprite.asset}`}
        {entity.script !== undefined && ` · script ${entity.script}`}
      </p>
    </div>
  )
}

/**
 * O painel que edita a entidade selecionada. Escreve no store; quem grava em disco
 * é o botão Salvar. Só mexe no que o formato já conhece.
 */
export function Inspector() {
  const selected = useSelected()

  return (
    <section className="flex flex-col gap-2 rounded border border-neutral-800 bg-neutral-900 p-3">
      <h2 className="text-sm font-semibold text-neutral-200">Inspetor</h2>

      {selected === null ? (
        <p className="text-xs text-neutral-500">Clique numa entidade da cena.</p>
      ) : (
        <Fields entity={selected} />
      )}
    </section>
  )
}
