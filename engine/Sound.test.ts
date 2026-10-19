import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Sound } from './Sound'

class FakeAudio {
  src = ''
  preload = ''
  loop = false
  volume = 1
  paused = true

  cloneNode(): FakeAudio {
    const copy = new FakeAudio()
    copy.src = this.src
    created.push(copy)
    return copy
  }

  addEventListener(): void {}

  play(): Promise<void> {
    this.paused = false
    return Promise.resolve()
  }

  pause(): void {
    this.paused = true
  }
}

let created: FakeAudio[] = []

beforeEach(() => {
  created = []
  vi.stubGlobal('document', {
    createElement: () => {
      const element = new FakeAudio()
      created.push(element)
      return element
    },
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function voicesPlaying(): FakeAudio[] {
  return created.filter((element) => !element.paused)
}

describe('Sound.silence', () => {
  it('cala a música e os efeitos que estão soando', () => {
    const sound = new Sound()
    sound.load('hit', 'hit.wav')
    sound.play('hit')
    sound.playMusic('theme.ogg')

    sound.silence()

    expect(voicesPlaying()).toHaveLength(0)
  })

  it('mantém os sons carregados: tocar depois da troca de cena ainda funciona', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sound = new Sound()
    sound.load('hit', 'hit.wav')
    sound.play('hit')

    sound.silence()
    sound.play('hit')

    expect(error).not.toHaveBeenCalled()
    expect(voicesPlaying()).toHaveLength(1)
  })
})

describe('Sound.stopAll', () => {
  it('continua esquecendo os sons carregados', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sound = new Sound()
    sound.load('hit', 'hit.wav')

    sound.stopAll()
    sound.play('hit')

    expect(error).toHaveBeenCalledTimes(1)
    expect(voicesPlaying()).toHaveLength(0)
  })

  it('também cala a música e os efeitos', () => {
    const sound = new Sound()
    sound.load('hit', 'hit.wav')
    sound.play('hit')
    sound.playMusic('theme.ogg')

    sound.stopAll()

    expect(voicesPlaying()).toHaveLength(0)
  })
})
