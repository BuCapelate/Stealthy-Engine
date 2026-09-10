import { Game, TileMap } from '@/engine'

import { Coin } from './Coin'
import { Player } from './Player'
import { COIN_SPOTS, MAP, START, TILE_SIZE, tileCenter } from './map'

import type { KeyMap } from '@/engine'

const WIDTH = 320
const HEIGHT = 240

const KEYS: KeyMap = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
}

/** Pega-moedas: o jogo mínimo que prova que a API pública basta. */
export class CoinGame extends Game {
  /** O personagem, para o HUD conseguir ler a pontuação dele. */
  readonly player: Player

  /** Quantas moedas existiam no começo. */
  readonly totalCoins = COIN_SPOTS.length

  constructor(canvas: HTMLCanvasElement) {
    super({ canvas, width: WIDTH, height: HEIGHT, keys: KEYS })

    this.sound.load('coin', '/exemplo/moeda.wav')

    this.scene.add(new TileMap(MAP, { tileSize: TILE_SIZE, colors: ['#2b2f3a'] }))

    const [startX, startY] = tileCenter(START[0], START[1])
    this.player = this.scene.add(new Player(startX, startY))
    this.player.sound = this.sound

    for (const [col, row] of COIN_SPOTS) {
      const [x, y] = tileCenter(col, row)
      this.scene.add(new Coin(x, y))
    }

    // O mapa tem quatro telas; sem isto, metade do jogo ficaria fora de vista.
    this.camera.follow(this.player)
    this.camera.centerOn(startX, startY)
  }

  /** Quantas moedas ainda estão no chão. Conta sem alocar, porque o HUD lê isto. */
  get coinsLeft(): number {
    let remaining = 0
    for (const entity of this.scene.entities) {
      if (entity.alive && entity instanceof Coin) remaining++
    }
    return remaining
  }

  /** Já pegou todas? */
  get won(): boolean {
    return this.coinsLeft === 0
  }
}
