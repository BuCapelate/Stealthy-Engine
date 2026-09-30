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
      // O stop() pode vir de dentro do próprio passo, por quem recebe o erro que a borda
      // absorveu: sem reconsultar running, os passos atrasados rodariam num jogo já parado.
      for (let i = 0; i < plan.steps && this.running; i++) this.options.update(this.fixedStep)
    }

    // Parou no meio do passo: o resto do quadro também não acontece. Quem impede o próximo é
    // este return, e não o cancelAnimationFrame do stop(): aquele cancela o pedido em aberto,
    // e o quadro que já está rodando não é cancelável.
    if (!this.running) return

    this.options.draw()
    this.options.afterFrame?.(elapsed)

    // A segunda guarda existe porque o stop() também pode vir de dentro do afterFrame — de um
    // inscrito que lança no notify, ou do save que falha ao gravar. Sem ela, o quadro seguinte
    // seria pedido com o jogo parado, e um start() depois deixaria dois laços encadeados.
    if (this.running) this.frameRequest = requestAnimationFrame(this.onFrame)
  }
}
