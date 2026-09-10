import { create } from 'zustand'

import type { EntityData, ProjectFile, SceneFile } from '@/app/project/format'
import type { OpenProject } from '@/app/project/open'
import type { EditedField } from '@/app/project/save'

/**
 * O estado que os painéis do editor dividem. Fica aqui, e não no React, porque
 * cena, inspetor, assets e console leem e escrevem as mesmas coisas.
 *
 * O jogo continua fora daqui: quem roda usa a ponte de `app/state/`, e este
 * store nunca entra no caminho do quadro.
 */

/**
 * O que o inspetor mexe numa entidade. Vem da mesma lista que a gravação usa, para
 * não existir campo que o editor muda e que nunca chega ao disco.
 */
export type EntityEdit = Partial<Pick<EntityData, EditedField>>

/** Uma linha do console. */
export interface Message {
  id: number
  kind: 'info' | 'erro'
  text: string
}

/** O console guarda as últimas mensagens; sessão longa não pode crescer sem fim. */
const MAX_MESSAGES = 200

let nextMessageId = 1

interface EditorState {
  root: string | null
  project: ProjectFile | null
  sceneName: string | null
  scene: SceneFile | null
  /** O JSON da cena como está no disco agora. A gravação parte dele. */
  rawScene: unknown
  assets: string[]
  assetUrl: ((path: string) => string) | null
  selectedId: string | null
  /** Há mudança que ainda não foi para o disco? */
  dirty: boolean
  messages: Message[]
  /** Sobe a cada abertura: é a chave que manda remontar a cena do zero. */
  generation: number

  opened(project: OpenProject, assets: string[]): void
  closed(): void
  select(id: string | null): void
  edit(id: string, changes: EntityEdit): void
  saved(text: string, written: SceneFile): void
  log(kind: Message['kind'], text: string): void
  clearMessages(): void
}

/** O store do editor. Use com seletor, para o painel só re-renderizar no que lhe cabe. */
export const useEditor = create<EditorState>((set) => ({
  root: null,
  project: null,
  sceneName: null,
  scene: null,
  rawScene: null,
  assets: [],
  assetUrl: null,
  selectedId: null,
  dirty: false,
  messages: [],
  generation: 0,

  opened: (project, assets) =>
    set((state) => ({
      root: project.root,
      project: project.project,
      sceneName: project.sceneName,
      scene: project.scene,
      rawScene: project.rawScene,
      assets,
      assetUrl: project.assetUrl,
      selectedId: project.scene.entities[0]?.id ?? null,
      dirty: false,
      generation: state.generation + 1,
    })),

  // Sem chamador em produção por enquanto: falhar ao abrir outro projeto deixou de
  // fechar o que já estava aberto. Volta a ter uso quando existir "fechar projeto".
  closed: () =>
    set({
      root: null,
      project: null,
      sceneName: null,
      scene: null,
      rawScene: null,
      assets: [],
      assetUrl: null,
      selectedId: null,
      dirty: false,
    }),

  select: (id) => set({ selectedId: id }),

  edit: (id, changes) =>
    set((state) => {
      if (state.scene === null) return {}

      const entities = state.scene.entities.map((entity) =>
        entity.id === id ? { ...entity, ...changes } : entity,
      )

      return { scene: { ...state.scene, entities }, dirty: true }
    }),

  saved: (text, written) =>
    set((state) => ({
      // O disco passa a ser o que acabou de sair daqui, sempre.
      rawScene: JSON.parse(text),
      // Mas só está limpo se ninguém editou durante a gravação. Zerar sem conferir
      // desabilitaria o botão Salvar com a última edição ainda só na memória.
      dirty: state.scene !== written,
    })),

  log: (kind, text) =>
    set((state) => ({
      messages: [...state.messages, { id: nextMessageId++, kind, text }].slice(-MAX_MESSAGES),
    })),

  clearMessages: () => set({ messages: [] }),
}))

/** A entidade selecionada agora, ou null. */
export function useSelected(): EntityData | null {
  return useEditor(
    (state) => state.scene?.entities.find((entity) => entity.id === state.selectedId) ?? null,
  )
}
