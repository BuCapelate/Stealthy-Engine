import { FIXED_STEP, MAX_FRAME_TIME } from './settings'

/** Quantos passos fixos o tempo decorrido pagou, e o que sobrou para o próximo quadro. */
export function stepsFor(
  elapsed: number,
  leftover: number,
  fixedStep: number = FIXED_STEP,
): { steps: number; leftover: number } {
  let pool = leftover + Math.min(elapsed, MAX_FRAME_TIME)
  let steps = 0
  while (pool >= fixedStep) {
    steps++
    pool -= fixedStep
  }
  return { steps, leftover: pool }
}

/** O que o laço precisa saber fazer a cada quadro. */
export interface GameLoopOptions {
  update(step: number): void
  draw(): void
  afterFrame?(elapsed: number): void
  fixedStep?: number
}

/**
 * Dono do tempo. Decide quando o jogo avança e quando é desenhado,
 * mas nunca faz nenhum dos dois trabalhos.
 */
export class GameLoop {
  private options: GameLoopOptions
  private fixedStep: number
  private frameRequest = 0
  private lastTime = 0
  private leftover = 0
  private running = false
  private pausedFlag = false

  constructor(options: GameLoopOptions) {
    this.options = options
    this.fixedStep = options.fixedStep ?? FIXED_STEP
  }

  /** O laço está rodando? */
  get isRunning(): boolean {
    return this.running
  }

  /** O jogo está pausado? Continua desenhando, mas não avança. */
  get paused(): boolean {
    return this.pausedFlag
  }

  /** Começa a rodar. Chamar duas vezes não cria dois laços. */
  start(): void {
    if (this.running) return
    this.running = true
    this.lastTime = performance.now()
    this.frameRequest = requestAnimationFrame(this.onFrame)
  }

  /** Para o laço. Sempre chame ao desmontar, ou recarregar deixa laços extras rodando. */
  stop(): void {
    this.running = false
    cancelAnimationFrame(this.frameRequest)
  }

  /** Congela o jogo sem parar de desenhar. */
  pause(): void {
    this.pausedFlag = true
    this.leftover = 0
  }

  /** Volta a avançar depois de pause(). */
  resume(): void {
    this.pausedFlag = false
  }

  private onFrame = (now: number): void => {
    if (!this.running) return

    const elapsed = (now - this.lastTime) / 1000
    this.lastTime = now

    if (!this.pausedFlag) {
      const plan = stepsFor(elapsed, this.leftover, this.fixedStep)
      this.leftover = plan.leftover
      for (let i = 0; i < plan.steps; i++) this.options.update(this.fixedStep)
    }

    this.options.draw()
    this.options.afterFrame?.(elapsed)

    this.frameRequest = requestAnimationFrame(this.onFrame)
  }
}
