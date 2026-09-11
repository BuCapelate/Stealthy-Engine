import { create } from 'zustand'

import type { EntityData, ProjectFile, SceneFile } from '@/app/project/format'
import type { ScriptSource } from '@/app/project/ModuleRegistry'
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

  /** Os scripts do projeto como estão agora, na memória: caminho para texto. */
  scripts: Record<string, string>
  /** Os mesmos, como estão no disco. A diferença entre os dois é o que falta salvar. */
  scriptsOnDisk: Record<string, string>
  /** Qual script o editor de código está mostrando. */
  openScript: string | null

  selectedId: string | null
  /** Há mudança que ainda não foi para o disco? */
  dirty: boolean
  messages: Message[]
  /** Sobe a cada abertura: é a chave que manda remontar a cena do zero. */
  generation: number

  opened(project: OpenProject, assets: string[], scripts: readonly ScriptSource[]): void
  closed(): void
  select(id: string | null): void
  edit(id: string, changes: EntityEdit): void
  openScriptFile(file: string | null): void
  editScript(file: string, source: string): void
  scriptsSaved(written: Record<string, string>): void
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
  scripts: {},
  scriptsOnDisk: {},
  openScript: null,
  selectedId: null,
  dirty: false,
  messages: [],
  generation: 0,

  opened: (project, assets, scripts) =>
    set((state) => {
      const sources: Record<string, string> = {}
      for (const script of scripts) sources[script.file] = script.source

      return {
        root: project.root,
        project: project.project,
        sceneName: project.sceneName,
        scene: project.scene,
        rawScene: project.rawScene,
        assets,
        assetUrl: project.assetUrl,
        scripts: sources,
        scriptsOnDisk: { ...sources },
        openScript: Object.keys(sources)[0] ?? null,
        selectedId: project.scene.entities[0]?.id ?? null,
        dirty: false,
        generation: state.generation + 1,
      }
    }),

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
      scripts: {},
      scriptsOnDisk: {},
      openScript: null,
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

  openScriptFile: (file) => set({ openScript: file }),

  editScript: (file, source) =>
    set((state) => ({ scripts: { ...state.scripts, [file]: source } })),

  // Recebe o texto que foi para o disco, e não só o nome: entre serializar e o
  // disco responder cabe uma tecla, e ela não pode virar "salvo" sem ter sido.
  scriptsSaved: (written) =>
    set((state) => ({ scriptsOnDisk: { ...state.scriptsOnDisk, ...written } })),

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

/** Os scripts que mudaram e ainda não foram para o disco. */
export function unsavedScripts(state: {
  scripts: Record<string, string>
  scriptsOnDisk: Record<string, string>
}): string[] {
  return Object.keys(state.scripts).filter(
    (file) => state.scripts[file] !== state.scriptsOnDisk[file],
  )
}

/** A entidade selecionada agora, ou null. */
export function useSelected(): EntityData | null {
  return useEditor(
    (state) => state.scene?.entities.find((entity) => entity.id === state.selectedId) ?? null,
  )
}
