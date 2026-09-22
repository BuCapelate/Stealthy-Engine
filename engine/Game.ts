import { Camera } from './Camera'
import { GameLoop } from './GameLoop'
import { Input } from './Input'
import { Renderer } from './Renderer'
import { Save } from './Save'
import { Scene } from './Scene'
import { Sound } from './Sound'
import { DEFAULT_HEIGHT, DEFAULT_WIDTH } from './settings'

import type { KeyMap } from './Input'
import type { SaveStorage } from './Save'

/** Opções para montar um jogo. */
export interface GameOptions {
  canvas: HTMLCanvasElement
  width?: number
  height?: number
  keys?: KeyMap
  background?: string
  /** Onde o save é guardado. Sem isto, ele vive só enquanto o jogo roda. */
  save?: SaveStorage
}

/**
 * O jogo inteiro: cena, entrada, desenho e tempo. Estenda para guardar
 * o que a interface precisa ler, como o jogador ou a pontuação.
 */
export class Game {
  /** O que existe agora. */
  readonly scene: Scene

  /** O que o jogador está pedindo. */
  readonly input: Input

  /** Quem pinta a cena. */
  readonly renderer: Renderer

  /** Quem manda no tempo. */
  readonly loop: GameLoop

  /** Os sons do jogo. */
  readonly sound: Sound

  /** O progresso do jogo, gravado sozinho depois de cada quadro em que mudou. */
  readonly save: Save

  /** O pedaço do mundo que aparece na tela. */
  readonly camera: Camera

  private listeners = new Set<() => void>()

  constructor(options: GameOptions) {
    const width = options.width ?? DEFAULT_WIDTH
    const height = options.height ?? DEFAULT_HEIGHT

    const context = options.canvas.getContext('2d')
    if (context === null) throw new Error('Este navegador não deu um contexto 2d para o canvas.')

    this.input = new Input(options.keys ?? {})
    this.sound = new Sound()
    this.save = new Save(options.save)
    this.scene = new Scene(this.input, this.sound, this.save)
    this.camera = new Camera(width, height)
    this.renderer = new Renderer(context, {
      width,
      height,
      background: options.background,
    })

    this.loop = new GameLoop({
      update: (step) => {
        this.scene.update(step)
        this.input.endStep()
        // Depois da cena: a câmera segue onde o alvo acabou de parar.
        this.camera.update(this.scene.tileMap?.worldBounds ?? null)
      },
      draw: () => this.renderer.draw(this.scene, this.camera),
      afterFrame: () => {
        this.notify()
        this.save.flush()
      },
    })
  }

  /** Começa a rodar. */
  start(): void {
    this.loop.start()
  }

  /** Ao desmontar: para o laço, solta o teclado, cala o som, esquece inscritos e grava o save. */
  stop(): void {
    this.loop.stop()
    this.input.dispose()
    this.sound.stopAll()
    this.listeners.clear()
    this.save.flush()
  }

  /** Congela o jogo sem parar de desenhar. */
  pause(): void {
    this.loop.pause()
  }

  /** Volta a avançar depois de pause(). */
  resume(): void {
    this.loop.resume()
  }

  /** Avisa a cada quadro desenhado. Devolve a função que cancela a inscrição. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify(): void {
    for (const listener of this.listeners) listener()
  }
}
