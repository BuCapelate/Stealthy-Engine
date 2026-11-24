import { Camera } from './Camera'
import { GameLoop } from './GameLoop'
import { HudLayer } from './Hud'
import { Input } from './Input'
import { Renderer } from './Renderer'
import { Save } from './Save'
import { Scene } from './Scene'
import { Sound } from './Sound'
import { createRandom } from './random'
import { DEFAULT_HEIGHT, DEFAULT_SEED, DEFAULT_WIDTH } from './settings'

import type { EntityGame } from './Entity'
import type { Hud, HudHost } from './Hud'
import type { KeyMap } from './Input'
import type { Random } from './random'
import type { SaveStorage } from './Save'

// Chave com prefixo: um jogo que guarda "random" por conta dele não briga com esta.
const RANDOM_STATE_KEY = 'stealthy.random'

/** Quem povoa a cena nova numa troca: recebe o nome pedido e a cena em branco. */
export type SceneLoader = (name: string, scene: Scene) => void

/** Opções para montar um jogo. */
export interface GameOptions {
  canvas: HTMLCanvasElement
  width?: number
  height?: number
  keys?: KeyMap
  background?: string
  /** Nome da cena em que o jogo começa. É o que restartScene recarrega. */
  sceneName?: string
  /** Semente do aleatório. Um estado guardado no save manda mais que ela. */
  seed?: number
  /** Onde o save é guardado. Sem isto, ele vive só enquanto o jogo roda. */
  save?: SaveStorage
  /** Para onde vai o erro que o laço absorveu, com o lugar em pt-BR. Sem isto, ele sai no console. */
  onError?: (place: string, error: unknown) => void
  /** O que quem hospeda faz quando o jogo pede para encerrar. Sem isto, o jogo para. */
  onQuit?: () => void
  /** Onde fica o arquivo de um asset, pelo nome. É o que a imagem da HUD usa; sem isto, ela não aparece. */
  assetUrl?: (name: string) => string
}

/**
 * O jogo inteiro: cena, entrada, desenho e tempo. Estenda para guardar
 * o que a interface precisa ler, como o jogador ou a pontuação.
 */
export class Game implements EntityGame {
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

  /** O sorteio do jogo: mesma semente, mesma sequência. O estado vai ao save ao trocar de cena, em quit() e em stop(). */
  readonly random: Random

  /** Textos, botões e imagens por cima do jogo, que somem na troca de cena. Sem setHudHost, nada aparece e nada quebra. */
  readonly hud: Hud

  private readonly hudLayer: HudLayer

  private readonly canvas: HTMLCanvasElement

  private showsCursor = true

  private currentScene: Scene

  private currentName: string

  private sceneLoader: SceneLoader | null = null

  private pendingScene: string | null = null

  private listeners = new Set<() => void>()

  private readonly onError?: (place: string, error: unknown) => void

  private readonly onQuit?: () => void

  private isReporting = false

  // Verdadeiro só enquanto a cena roda um passo: é o que separa o script que pausa da barra do editor.
  private stepping = false

  // A pausa de agora foi pedida de dentro do passo (ou nasceu na troca de cena): só ela é
  // conferida, a cada passo, até alguém despausar. Pausa de fora nunca é recusada.
  private pausedByScript = false

  // O estado do sorteio que já está marcado no save, e se a chave dele está lá. Sem as duas
  // marcas, todo jogo gravava o save — mesmo o que nunca sorteia nem guarda nada.
  private markedRandomState: number

  private hasRandomStateInSave: boolean

  constructor(options: GameOptions) {
    const width = options.width ?? DEFAULT_WIDTH
    const height = options.height ?? DEFAULT_HEIGHT

    const context = options.canvas.getContext('2d')
    if (context === null) throw new Error('Este navegador não deu um contexto 2d para o canvas.')

    this.onError = options.onError
    this.onQuit = options.onQuit
    this.canvas = options.canvas
    this.input = new Input(options.keys ?? {}, options.canvas)
    this.sound = new Sound()
    this.save = new Save(options.save)
    this.random = createRandom(options.seed ?? DEFAULT_SEED)
    // O estado guardado manda sobre a semente: é o que faz carregar um save continuar a
    // mesma sequência, em vez de sortear tudo de novo. Sem estado, o fallback é a semente.
    this.random.setState(this.save.get(RANDOM_STATE_KEY, this.random.getState()))
    // A marca começa onde o gerador começou: o save só é tocado por quem sorteia de verdade.
    this.markedRandomState = this.random.getState()
    this.hasRandomStateInSave = this.save.has(RANDOM_STATE_KEY)
    this.currentName = options.sceneName ?? ''
    this.camera = new Camera(width, height)
    this.hudLayer = new HudLayer(options.assetUrl)
    this.hud = this.hudLayer
    this.renderer = new Renderer(context, {
      width,
      height,
      background: options.background,
    })

    this.loop = new GameLoop({
      update: (step) => {
        // Antes do passo, nunca dentro dele: a cena velha é desmontada enquanto ninguém
        // percorre a lista dela, e os passos atrasados deste quadro já caem na cena nova.
        this.applyPendingScene()
        // Depois da troca e antes de qualquer script: a câmera que vale é a do fim do passo anterior;
        // no primeiro passo depois da troca de cena, a que o carregador pôs.
        this.input.startStep(this.camera.x, this.camera.y)
        // Borda do laço: erro que escapa daqui cancela o próximo quadro e o jogo não volta
        // a andar, porque start() não religa laço cujo running ficou preso em true.
        try {
          this.stepping = true
          // Dentro do passo e antes da cena: o onClick é script, e o que ele pausa ou despausa
          // vale para este mesmo passo, como valeria vindo do update de uma entidade.
          this.runHudClicks()
          this.currentScene.update(step)
          // Depois da cena: a câmera segue onde o alvo acabou de parar.
          this.camera.update(this.currentScene.tileMap?.worldBounds ?? null)
        } catch (error) {
          this.reportLoopError('no passo do jogo', error)
        } finally {
          this.stepping = false
          // Antes do endStep, e a cada passo pausado: o menu que sai da cena sem despausar
          // também deixa o jogo sem volta. Com troca pendente a conferência espera o passo seguinte.
          if (this.pausedByScript && this.pendingScene === null) this.checkPauseHasWayOut()
          // Também quando o passo falha: sem isto, uma tecla recém-pressionada continuaria
          // "recém" em todos os passos seguintes.
          this.input.endStep()
        }
      },
      draw: () => this.renderer.draw(this.currentScene, this.camera),
      afterFrame: () => {
        // De novo aqui porque o update não roda com o laço pausado (game.loop.pause()): sem
        // isto, o menu de pausa pediria a troca e nada aconteceria até alguém despausar.
        this.applyPendingScene()
        // Depois da troca: a âncora segue a câmera da cena que vai aparecer.
        try {
          this.hudLayer.followAnchors(this.camera.x, this.camera.y)
        } catch (error) {
          this.reportLoopError('ao mover a HUD presa às entidades', error)
        }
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

    // A cena por último: ela guarda este jogo, e membro ainda não atribuído chegaria undefined a ela.
    this.currentScene = new Scene(this.input, this.sound, this.save, this)
  }

  /** O que existe agora. Muda só por goToScene e restartScene, que desmontam a cena velha. */
  get scene(): Scene {
    return this.currentScene
  }

  /** O nome da cena de agora, o mesmo que restartScene recarrega. */
  get sceneName(): string {
    return this.currentName
  }

  /** O jogo está pausado? Pausado, só quem tem runsWhilePaused recebe update; o desenho continua. */
  get isPaused(): boolean {
    return this.currentScene.paused
  }

  /** Falso esconde a seta do mouse sobre o jogo. Continua valendo na troca de cena. */
  get cursorVisible(): boolean {
    return this.showsCursor
  }

  set cursorVisible(visible: boolean) {
    if (visible === this.showsCursor) return
    this.showsCursor = visible
    this.canvas.style.cursor = visible ? '' : 'none'
  }

  /** Começa a rodar. */
  start(): void {
    this.loop.start()
  }

  /** Ao desmontar: para o laço, solta o teclado e o mouse, devolve o cursor, cala o som, esquece inscritos, limpa a HUD e grava o save. */
  stop(): void {
    this.loop.stop()
    this.input.dispose()
    // Sem condição: o mesmo canvas pode receber outro jogo, e a seta escondida ficaria presa nele.
    this.showsCursor = true
    this.canvas.style.cursor = ''
    this.sound.stopAll()
    this.listeners.clear()
    this.recordRandomState()
    // A mesma borda do quadro: erro no desmonte subiria pelo cleanup de quem montou o jogo.
    try {
      this.save.flush()
    } catch (error) {
      this.reportLoopError('ao gravar o save, ao parar o jogo', error)
    }
    this.clearHud('ao limpar a HUD, ao parar o jogo')
  }

  /** Pausa no próximo passo, ou no mesmo se vier de um clique da HUD (a fila roda antes do update). Só as entidades com runsWhilePaused continuam rodando: é nelas que fica a tecla que despausa. */
  pause(): void {
    this.currentScene.paused = true
    if (this.stepping) this.pausedByScript = true
  }

  /** Despausa a partir do próximo passo. */
  resume(): void {
    // O que foi apertado durante a pausa fica na pausa. Sem isto, a tecla que pausou
    // chega "recém pressionada" ao primeiro passo depois do resume e pausa o jogo de
    // novo na hora. Só de fora do passo e só na transição: quem chama resume() de dentro
    // dele é um script, e jogar fora as bordas esconderia a tecla das entidades que ainda
    // vão receber update neste mesmo passo.
    if (this.currentScene.paused && !this.stepping) this.input.endStep()
    this.currentScene.paused = false
    this.pausedByScript = false
  }

  /** Diz quem povoa a cena numa troca. Registre ao montar o jogo, antes da primeira troca. */
  setSceneLoader(loader: SceneLoader): void {
    this.sceneLoader = loader
  }

  /** Diz quem desenha a HUD. Registre ao montar o jogo, antes do primeiro passo; trocar limpa a HUD. */
  setHudHost(host: HudHost | null): void {
    this.hudLayer.setHost(host)
  }

  /** Troca para a cena com este nome. A troca acontece entre passos, nunca no meio de um. */
  goToScene(name: string): void {
    if (typeof name !== 'string' || name.trim() === '') {
      throw new Error('game.goToScene: o nome da cena deveria ser um texto não vazio.')
    }
    this.pendingScene = name
  }

  /** Recomeça a cena de agora do zero, como quem perde uma vida. */
  restartScene(): void {
    if (this.currentName === '') {
      throw new Error(
        'game.restartScene: este jogo não disse em que cena começou. Passe sceneName ao montar o jogo, ou chame goToScene com o nome.',
      )
    }
    this.goToScene(this.currentName)
  }

  /** Encerra o jogo e devolve o controle a quem o hospeda. Sem gancho, o jogo para. */
  quit(): void {
    this.recordRandomState()
    // Grava agora: quem hospeda pode fechar a janela dentro do gancho, e aí não existe
    // próximo quadro para o save sair.
    try {
      this.save.flush()
    } catch (error) {
      this.reportLoopError('ao gravar o save, ao encerrar o jogo', error)
    }

    if (this.onQuit === undefined) {
      this.stop()
      return
    }

    // A mesma borda do erro: o gancho é código de fora, e quem chama quit() costuma ser
    // um script, de dentro do passo.
    try {
      this.onQuit()
    } catch (error) {
      this.reportLoopError('ao encerrar o jogo', error)
    }
  }

  /** Avisa a cada quadro desenhado. Devolve a função que cancela a inscrição. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * O único caminho de troca, e ele desmonta o que a cena velha segurava. Roda entre
   * passos, nos dois pontos do quadro por onde o laço passa mesmo pausado.
   */
  private applyPendingScene(): void {
    const name = this.pendingScene
    if (name === null) return

    // Zerado antes da troca: um goToScene vindo de um onDestroy ou do carregador vale
    // para a troca seguinte, em vez de reentrar nesta.
    this.pendingScene = null

    // Borda: o carregador é código de fora da engine, e aqui é entre quadros, onde um
    // erro que escape mata o laço.
    try {
      const loader = this.sceneLoader
      if (loader === null) {
        throw new Error(
          `Não há como carregar a cena "${name}": registre o carregador com game.setSceneLoader antes de trocar de cena.`,
        )
      }

      // Primeiro a parte que volta atrás, e só depois a que não volta: enquanto não se
      // sabe se a cena pedida existe, nada da cena velha é desmontado. Quem descobre que
      // ela não existe é o carregador, lançando, e aí um nome errado no goToScene custava
      // o jogo inteiro: tela vazia, com restartScene repetindo para sempre o nome que falhou.
      const oldScene = this.currentScene
      const oldName = this.currentName
      const oldTarget = this.camera.following
      const oldBounds = this.camera.bounds
      const oldCameraX = this.camera.x
      const oldCameraY = this.camera.y

      // Solta antes de povoar: quem diz a quem a câmera obedece é o carregador da cena
      // nova, e o limite manual da cena velha venceria o do mapa da nova.
      this.camera.follow(null)
      this.camera.bounds = null
      // E de volta à origem, aqui e não depois: quem diz onde a câmera fica é o carregador da
      // cena nova, que a manda seguir alguém ou centraliza num ponto. Sem isto, a cena que não
      // mexe na câmera herdava a posição da cena velha, e o jogador via o vazio de fora do mapa
      // dela — sem erro nenhum, porque a cena está viva e sendo desenhada.
      this.camera.x = 0
      this.camera.y = 0

      // Trocada antes de povoar: um carregador que leia game.scene tem de ver a nova.
      this.currentScene = new Scene(this.input, this.sound, this.save, this)
      this.currentName = name

      try {
        loader(name, this.currentScene)
      } catch (error) {
        // A troca não aconteceu, então nada dela fica: o jogo volta à cena velha, que
        // continua inteira e jogável porque o desmonte está depois daqui. A cena nova,
        // meio povoada, é descartada sem onDestroy — ninguém nela recebeu onStart, e
        // chamar um sem o outro inverteria o ciclo de vida da entidade.
        this.currentScene = oldScene
        this.currentName = oldName
        this.camera.follow(oldTarget)
        this.camera.bounds = oldBounds
        this.camera.x = oldCameraX
        this.camera.y = oldCameraY
        throw error
      }

      // Daqui para baixo a cena nova existe e está povoada, e o que vem não tem volta.

      // silence() e não stopAll(): aquele também esqueceria os sons já carregados, e o
      // jogo ficaria mudo da segunda cena em diante. Depois do carregador, como todo o
      // resto do desmonte: a troca que falha não pode calar a cena em que o jogo ficou.
      this.sound.silence()

      // Borda própria, como a de todo código de fora: um onDestroy que lança não pode
      // cancelar a troca. Aqui a cena nova já está instalada e povoada, e voltar à velha
      // deixaria o jogo numa cena meio morta, cujo sweep do passo seguinte chamava de
      // novo o onDestroy de quem já tinha morrido.
      try {
        oldScene.dispose()
      } catch (error) {
        this.reportLoopError(`ao desmontar a cena "${oldName}"`, error)
      }

      // Depois do desmonte, que pode criar HUD num onDestroy; e leva junto os cliques nos
      // botões da cena velha que ainda esperavam o passo.
      this.clearHud(`ao limpar a HUD da cena "${oldName}"`)

      // A pausa da cena velha não passa; a que o carregador ou um onDestroy do desmonte puseram
      // na cena nova é de script, e o primeiro passo dela confere se há saída.
      this.pausedByScript = this.currentScene.paused

      // A pausa era da cena velha (ou do laço, por game.loop.pause()): sem isto, a troca
      // abriria uma cena congelada. As bordas do teclado ficam com a cena velha, como no fim
      // de um passo: a tecla apertada na tela de pausa não chega "recém pressionada" à cena nova.
      if (oldScene.paused || this.loop.paused) {
        this.loop.resume()
        this.input.endStep()
      }

      this.recordRandomState()
    } catch (error) {
      this.reportLoopError(`ao trocar para a cena "${name}"`, error)
    }
  }

  private checkPauseHasWayOut(): void {
    const scene = this.currentScene
    if (!scene.paused) {
      this.pausedByScript = false
      return
    }

    const list = scene.entities
    for (let i = 0; i < list.length; i++) {
      if (list[i].alive && list[i].runsWhilePaused) return
    }
    if (this.hudLayer.hasClickableButton()) return

    scene.paused = false
    this.pausedByScript = false
    this.reportLoopError(
      'ao pausar o jogo',
      new Error(
        'um script pausou o jogo, mas nenhuma entidade tem runsWhilePaused = true e não há botão visível e ligado na HUD, e ninguém poderia despausar. Marque a entidade do menu de pausa com runsWhilePaused = true, ou mostre na HUD um botão que chame game.resume().',
      ),
    )
  }

  private runHudClicks(): void {
    for (let onClick = this.hudLayer.takeClick(); onClick !== null; onClick = this.hudLayer.takeClick()) {
      try {
        onClick()
      } catch (error) {
        this.reportLoopError('no clique de um botão da HUD', error)
      }
    }
  }

  // Quem desenha a HUD é código de fora da engine: um erro dele não pode cancelar a troca
  // de cena nem o desmonte do jogo.
  private clearHud(place: string): void {
    try {
      this.hudLayer.clear()
    } catch (error) {
      this.reportLoopError(place, error)
    }
  }

  private recordRandomState(): void {
    const state = this.random.getState()
    // Nada sorteado desde a última marca. Sem esta saída, um jogo que nunca usa save nem
    // sorteio criava um arquivo no disco de quem joga, só com esta chave interna da engine.
    if (state === this.markedRandomState) return

    // A chave saiu do save, e quem a tirou foi um clear() de "novo jogo": a engine não a
    // ressuscita com o estado já avançado, senão a partida nova continuaria a sequência da
    // antiga em vez de recomeçar na semente.
    if (this.hasRandomStateInSave && !this.save.has(RANDOM_STATE_KEY)) {
      this.markedRandomState = state
      this.hasRandomStateInSave = false
      return
    }

    this.save.set(RANDOM_STATE_KEY, state)
    this.markedRandomState = state
    this.hasRandomStateInSave = true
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
