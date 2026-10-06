import { create } from 'zustand'

import { blocksPathFor } from '@/app/project/format'

import type { EntityData, ProjectFile, SceneFile } from '@/app/project/format'
import type { ScriptSource } from '@/app/project/ModuleRegistry'
import type { BlockSource } from '@/app/project/scripts'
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
  /**
   * Os arquivos de blocos, indexados pelo **script** a que pertencem. O texto vai cru:
   * quem entende o formato é o Blockly.
   */
  blocks: Record<string, string>
  /** Os mesmos, como estão no disco. */
  blocksOnDisk: Record<string, string>
  /**
   * O último código que as peças escreveram em cada script, nesta sessão. É o que deixa
   * a aba de blocos saber que um `.ts` igual a ele não foi editado à mão.
   */
  blocksWritten: Record<string, string>

  /** Qual script o editor de código e o de blocos estão mostrando. */
  openScript: string | null

  selectedId: string | null
  /** Há mudança que ainda não foi para o disco? */
  dirty: boolean
  messages: Message[]
  /** Sobe a cada abertura: é a chave que manda remontar a cena do zero. */
  generation: number

  opened(
    project: OpenProject,
    assets: string[],
    scripts: readonly ScriptSource[],
    blocks: readonly BlockSource[],
  ): void
  closed(): void
  select(id: string | null): void
  edit(id: string, changes: EntityEdit): void
  openScriptFile(file: string | null): void
  editScript(file: string, source: string): void
  scriptsSaved(written: Record<string, string>): void
  editBlocks(script: string, json: string): void
  /** As peças escreveram o `.ts`: muda o script e lembra que foram elas. */
  writeFromBlocks(script: string, source: string): void
  /**
   * O Blockly abriu a montagem e a devolveu no formato dele. Se não havia mudança
   * pendente, esse passa a ser o texto de referência, e desfazer até ele limpa a marca.
   */
  blocksOpened(script: string, json: string): void
  blocksSaved(written: Record<string, string>): void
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
  blocks: {},
  blocksOnDisk: {},
  blocksWritten: {},
  openScript: null,
  selectedId: null,
  dirty: false,
  messages: [],
  generation: 0,

  opened: (project, assets, scripts, blocks) =>
    set((state) => {
      const sources: Record<string, string> = {}
      for (const script of scripts) sources[script.file] = script.source

      const assembled: Record<string, string> = {}
      for (const blockSource of blocks) assembled[blockSource.file] = blockSource.json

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
        blocks: assembled,
        blocksOnDisk: { ...assembled },
        blocksWritten: {},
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
      blocks: {},
      blocksOnDisk: {},
      blocksWritten: {},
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

  editBlocks: (script, json) =>
    set((state) => ({ blocks: { ...state.blocks, [script]: json } })),

  writeFromBlocks: (script, source) =>
    set((state) => ({
      scripts: { ...state.scripts, [script]: source },
      blocksWritten: { ...state.blocksWritten, [script]: source },
    })),

  blocksOpened: (script, json) =>
    set((state) => {
      if (state.blocks[script] !== state.blocksOnDisk[script]) return {}

      return {
        blocks: { ...state.blocks, [script]: json },
        blocksOnDisk: { ...state.blocksOnDisk, [script]: json },
      }
    }),

  // Como o dos scripts: recebe o texto que foi para o disco, e não só o nome.
  blocksSaved: (written) =>
    set((state) => ({ blocksOnDisk: { ...state.blocksOnDisk, ...written } })),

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

/** O que difere entre o que está na memória e o que está no disco. */
function changed(current: Record<string, string>, onDisk: Record<string, string>): string[] {
  return Object.keys(current).filter((file) => current[file] !== onDisk[file])
}

/** Os scripts que mudaram e ainda não foram para o disco. */
export function unsavedScripts(state: {
  scripts: Record<string, string>
  scriptsOnDisk: Record<string, string>
}): string[] {
  return changed(state.scripts, state.scriptsOnDisk)
}

/**
 * Os blocos que mudaram e ainda não foram para o disco. Devolve o caminho do
 * **script**, que é como o store os indexa; o arquivo a gravar é o `.blocos.json` dele.
 */
export function unsavedBlocks(state: {
  blocks: Record<string, string>
  blocksOnDisk: Record<string, string>
}): string[] {
  return changed(state.blocks, state.blocksOnDisk)
}

/**
 * O que está só na memória, na ordem em que o aviso as lista: a cena, os scripts e os arquivos de
 * blocos. Quem decide quando trocar de projeto ou exportar é o usuário, e olhar só a cena deixava
 * o texto digitado sumir sem pergunta. Os blocos saem pelo `.blocos.json`, que é o arquivo que o
 * usuário reconhece, e não pelo caminho do script, que é como o store os indexa.
 */
export function unsavedParts(state: {
  dirty: boolean
  scripts: Record<string, string>
  scriptsOnDisk: Record<string, string>
  blocks: Record<string, string>
  blocksOnDisk: Record<string, string>
}): string[] {
  return [
    ...(state.dirty ? ['a cena'] : []),
    ...unsavedScripts(state),
    ...unsavedBlocks(state).map(blocksPathFor),
  ]
}

/** A entidade selecionada agora, ou null. */
export function useSelected(): EntityData | null {
  return useEditor(
    (state) => state.scene?.entities.find((entity) => entity.id === state.selectedId) ?? null,
  )
}
