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
  /** Para onde vai o erro que o laço absorveu, com o lugar em pt-BR. Sem isto, ele sai no console. */
  onError?: (place: string, error: unknown) => void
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

  private readonly onError?: (place: string, error: unknown) => void

  private isReporting = false

  constructor(options: GameOptions) {
    const width = options.width ?? DEFAULT_WIDTH
    const height = options.height ?? DEFAULT_HEIGHT

    const context = options.canvas.getContext('2d')
    if (context === null) throw new Error('Este navegador não deu um contexto 2d para o canvas.')

    this.onError = options.onError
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
        // Borda do laço: erro que escapa daqui cancela o próximo quadro e o jogo não volta
        // a andar, porque start() não religa laço já morto.
        try {
          this.scene.update(step)
          // Depois da cena: a câmera segue onde o alvo acabou de parar.
          this.camera.update(this.scene.tileMap?.worldBounds ?? null)
        } catch (error) {
          this.reportLoopError('no passo do jogo', error)
        } finally {
          // Também quando o passo falha: sem isto, uma tecla recém-pressionada continuaria
          // "recém" em todos os passos seguintes.
          this.input.endStep()
        }
      },
      draw: () => this.renderer.draw(this.scene, this.camera),
      afterFrame: () => {
        // Borda própria, antes da do save: inscrito que lança não pode levar junto o
        // save daquele quadro, que é gravado logo abaixo.
        try {
          this.notify()
        } catch (error) {
          this.reportLoopError('ao avisar quem observa o jogo', error)
        }
        // A mesma borda: quem grava o save é de fora da engine, e save.set recusa valor inválido.
        try {
          this.save.flush()
        } catch (error) {
          this.reportLoopError('ao gravar o save, depois do quadro', error)
        }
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
    // A mesma borda do quadro: erro no desmonte subiria pelo cleanup de quem montou o jogo.
    try {
      this.save.flush()
    } catch (error) {
      this.reportLoopError('ao gravar o save, ao parar o jogo', error)
    }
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

  private reportLoopError(place: string, error: unknown): void {
    // O onError é código de fora, chamado de dentro do catch: se ele lançasse, a exceção
    // atravessaria o quadro e o laço morreria pelo canal que existe para evitar isso.
    // E ele costuma chamar stop(), cujo save pode falhar e voltar aqui: enquanto um erro
    // está sendo entregue, o seguinte vai direto para o console, em vez de reentrar.
    if (this.onError !== undefined && !this.isReporting) {
      this.isReporting = true
      try {
        this.onError(place, error)
        return
      } catch (reportError) {
        console.error('Erro em quem recebe os erros do jogo.', reportError)
      } finally {
        this.isReporting = false
      }
    }
    // A frase só vale enquanto o laço anda: no stop() o jogo já parou, e prometer o contrário
    // seria mentir para quem lê o console.
    const ending = this.loop.isRunning ? ' O jogo continua rodando.' : ''
    console.error(`Erro ${place}.${ending}`, error)
  }
}
