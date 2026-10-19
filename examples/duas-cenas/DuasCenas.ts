import { Game } from '@/engine'

import { Alvo, Heroi, Titulo } from './entidades'

import type { KeyMap, Scene } from '@/engine'

const TECLAS: KeyMap = {
  esquerda: ['KeyA', 'ArrowLeft'],
  direita: ['KeyD', 'ArrowRight'],
  cima: ['KeyW', 'ArrowUp'],
  baixo: ['KeyS', 'ArrowDown'],
  confirmar: ['Enter'],
  pausar: ['KeyP'],
  reiniciar: ['KeyR'],
  sair: ['Escape'],
}

/**
 * Um jogo com duas cenas, menu e fase. O carregador só povoa a cena em branco
 * que o jogo entrega; trocar, pausar e sair são chamadas do próprio jogo.
 */
export class DuasCenas extends Game {
  constructor(canvas: HTMLCanvasElement, onQuit?: () => void) {
    super({ canvas, keys: TECLAS, sceneName: 'menu', seed: 42, onQuit })

    this.setSceneLoader(this.povoar)
    this.povoar('menu', this.scene)
  }

  /** O botão de pausa da HUD: com o jogo parado, só quem está fora da cena consegue voltar. */
  alternarPausa(): void {
    if (this.isPaused) this.resume()
    else this.pause()
  }

  private povoar = (name: string, scene: Scene): void => {
    if (name === 'menu') {
      scene.add(new Titulo())
      return
    }

    if (name !== 'fase') {
      throw new Error(`Não existe a cena "${name}". Este jogo tem as cenas "menu" e "fase".`)
    }

    scene.add(new Alvo(this.random.int(20, 300), this.random.int(20, 220)))
    scene.add(new Heroi(160, 120))
  }
}
