/** Gerador de números aleatórios com semente: a mesma semente dá sempre a mesma sequência. */
export interface Random {
  /** Próximo número em [0, 1), como o Math.random, mas repetível. */
  next(): number
  /** Próximo inteiro entre min e max, os dois incluídos. */
  int(min: number, max: number): number
  /** O estado atual, um inteiro que cabe no save. */
  getState(): number
  /** Volta o gerador a um estado lido de getState (ou do save): a sequência segue dali. */
  setState(state: number): void
}

const UINT32_RANGE = 4294967296
// Passo do mulberry32: o número que faz o estado visitar os 2^32 valores antes de repetir.
const STATE_STEP = 0x6d2b79f5

function toState(value: number, origin: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${origin}: a semente deveria ser um número finito.`)
  }
  return Math.trunc(value) >>> 0
}

/** Cria um gerador a partir de uma semente. Semente igual, sequência igual. */
export function createRandom(seed: number): Random {
  let state = toState(seed, 'createRandom')

  // Um objeto só, criado aqui: chamar next() ou int() no loop não aloca nada.
  const random: Random = {
    next() {
      state = (state + STATE_STEP) >>> 0
      let mixed = Math.imul(state ^ (state >>> 15), state | 1)
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
      return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE
    },

    int(min, max) {
      if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
        throw new Error(`random.int(${min}, ${max}): min e max deveriam ser inteiros, com min até max.`)
      }
      return min + Math.floor(random.next() * (max - min + 1))
    },

    getState: () => state,

    setState(next) {
      state = toState(next, 'random.setState')
    },
  }
  return random
}
