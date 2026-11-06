'use client'

import { useId, useState } from 'react'

import { DEFAULT_ENTITY_COLOR, DEFAULT_HITBOX_SIZE } from '@/engine'
import { useEditor, useSelected } from './store'

import type { EntityData, ShapeData } from '@/app/project/format'
import type { ReactNode } from 'react'

const FIELD =
  'w-full rounded border border-field-border bg-field px-2 py-1 text-sm text-text outline-none focus:border-accent'

/** Raio padrão de um círculo novo: metade da caixa padrão, para o tamanho bater. */
const DEFAULT_RADIUS = DEFAULT_HITBOX_SIZE / 2

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid grid-cols-[6rem_1fr] items-center gap-2">
      <span className="text-xs text-text-muted">{label}</span>
      {children}
    </label>
  )
}

function Pair({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <div role="group" aria-labelledby={titleId} className="flex flex-col gap-1">
      <span id={titleId} className="text-xs font-semibold text-text-muted">
        {title}
      </span>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  )
}

function Stacked({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{label}</span>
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
        <Pair title="Tamanho">
          <Stacked label="Largura">
            <NumberField value={shape.width} onChange={(width) => onChange({ ...shape, width })} />
          </Stacked>
          <Stacked label="Altura">
            <NumberField
              value={shape.height}
              onChange={(height) => onChange({ ...shape, height })}
            />
          </Stacked>
        </Pair>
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

      <Pair title="Posição">
        <Stacked label="X">
          <NumberField value={entity.x} onChange={(x) => edit(entity.id, { x })} />
        </Stacked>
        <Stacked label="Y">
          <NumberField value={entity.y} onChange={(y) => edit(entity.id, { y })} />
        </Stacked>
      </Pair>

      <Row label="Cor">
        <div className="flex items-center gap-2">
          <input
            type="color"
            className="h-7 w-9 rounded border border-field-border bg-field"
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
          className="h-4 w-4 justify-self-start accent-accent"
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

      <p className="mt-1 text-xs text-text-muted">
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
    <section className="flex flex-col gap-2 px-3 py-2">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-text-muted">Inspetor</h2>

      {selected === null ? (
        <p className="text-xs text-text-muted">Clique numa entidade da cena.</p>
      ) : (
        <Fields entity={selected} />
      )}
    </section>
  )
}
