/**
 * Os sons do jogo. Chama-se Sound e não Audio de propósito: Audio já é um nome
 * do navegador, e sombreá-lo dentro do código de quem usa a engine confunde.
 */
export class Sound {
  /** Volume geral, de 0 a 1. Multiplica o volume de cada som. */
  volume = 1

  private clips = new Map<string, HTMLAudioElement>()
  private voices = new Set<HTMLAudioElement>()
  private music: HTMLAudioElement | null = null

  /** Guarda um efeito sob um nome curto, para tocar depois sem pensar em caminho. */
  load(name: string, url: string): void {
    if (typeof document === 'undefined') return

    const clip = document.createElement('audio')
    clip.src = url
    clip.preload = 'auto'
    this.clips.set(name, clip)
  }

  /** Toca um efeito já carregado. Vários ao mesmo tempo não se atrapalham. */
  play(name: string, volume = 1): void {
    const clip = this.clips.get(name)
    if (clip === undefined) {
      console.error(`Som desconhecido: ${name}. Carregue com sound.load antes de tocar.`)
      return
    }

    // Clonar deixa o mesmo efeito soar sobreposto, em vez de reiniciar o anterior.
    const voice = clip.cloneNode() as HTMLAudioElement
    voice.volume = Math.max(0, Math.min(1, volume * this.volume))

    // Guardar a voz é o que permite calar tudo ao desmontar; sem isso, o som
    // continua tocando depois de o jogo morrer.
    this.voices.add(voice)
    voice.addEventListener('ended', () => this.voices.delete(voice), { once: true })

    void voice.play().catch(() => {
      // O navegador recusa som antes do primeiro clique. Não é erro do jogo.
      this.voices.delete(voice)
    })
  }

  /** Toca uma música em laço, trocando a que estiver tocando. */
  playMusic(url: string, volume = 1): void {
    if (typeof document === 'undefined') return

    this.stopMusic()

    const music = document.createElement('audio')
    music.src = url
    music.loop = true
    music.volume = Math.max(0, Math.min(1, volume * this.volume))
    this.music = music
    void music.play().catch(() => {
      // Idem: sem interação do usuário, o navegador segura o áudio.
    })
  }

  /** Para a música, se houver alguma tocando. */
  stopMusic(): void {
    if (this.music === null) return
    this.music.pause()
    this.music = null
  }

  /** Cala a música e os efeitos que ainda soam, mas mantém os sons carregados para tocar de novo. */
  silence(): void {
    this.stopMusic()
    for (const voice of this.voices) voice.pause()
    this.voices.clear()
  }

  /** Cala tudo: música, efeitos ainda soando, e esquece os carregados. */
  stopAll(): void {
    this.silence()
    this.clips.clear()
  }
}
