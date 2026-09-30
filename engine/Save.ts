/** Um valor que cabe no save: número, texto ou verdadeiro/falso. */
export type SaveValue = number | string | boolean

/** Quem guarda o save de verdade. A engine não sabe se é disco, memória ou outra coisa. */
export interface SaveStorage {
  /** O que estava guardado quando o jogo abriu. */
  read(): unknown
  /**
   * Grava tudo. Chamado no máximo uma vez por quadro, e só quando algo mudou. O objeto
   * continua sendo da engine: serialize na hora, não guarde a referência. Erro que escapar
   * daqui é registrado, e a mudança continua marcada para a gravação seguinte.
   */
  write(values: Readonly<Record<string, SaveValue>>): void
}

/** Save que não sai da memória: some quando o jogo para. */
const MEMORY_ONLY: SaveStorage = {
  read: () => ({}),
  write: () => {},
}

function isSaveValue(value: unknown): value is SaveValue {
  if (typeof value === 'number') return Number.isFinite(value)
  return typeof value === 'string' || typeof value === 'boolean'
}

/**
 * O progresso do jogo, por chave. Mexer nele só marca que mudou: quem grava é o jogo,
 * uma vez por quadro, para um "guardar" dentro do update não escrever no disco a cada passo.
 */
export class Save {
  // Sem protótipo: uma chave "__proto__" vinda do arquivo viraria herança, e não valor.
  private values: Record<string, SaveValue> = Object.create(null)
  private changed = false
  private readonly storage: SaveStorage

  constructor(storage: SaveStorage = MEMORY_ONLY) {
    this.storage = storage

    const stored = storage.read()
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return

    // O arquivo pode ter sido mexido à mão: o que não é valor de save fica de fora.
    for (const [key, value] of Object.entries(stored)) {
      if (isSaveValue(value)) this.values[key] = value
    }
  }

  /** O valor guardado na chave, ou o padrão quando não há, ou quando é de outro tipo. */
  get(key: string, fallback: number): number
  get(key: string, fallback: string): string
  get(key: string, fallback: boolean): boolean
  get(key: string, fallback: SaveValue): SaveValue {
    const value = this.values[key]
    return typeof value === typeof fallback ? value : fallback
  }

  /**
   * Guarda um valor na chave. O jogo grava sozinho, logo depois do quadro. Valor que não é
   * número finito, texto ou true/false lança erro, e dentro do Game o laço sobrevive: a falha
   * é registrada e o quadro seguinte acontece.
   */
  set(key: string, value: SaveValue): void {
    if (typeof key !== 'string' || key.trim() === '') {
      throw new Error('save.set: a chave deveria ser um texto não vazio.')
    }
    if (!isSaveValue(value)) {
      throw new Error(`save.set("${key}"): o valor deveria ser número, texto ou true/false.`)
    }

    if (this.values[key] === value) return
    this.values[key] = value
    this.changed = true
  }

  /** Há algo guardado nesta chave? */
  has(key: string): boolean {
    return key in this.values
  }

  /** Apaga uma chave. */
  remove(key: string): void {
    if (!(key in this.values)) return
    delete this.values[key]
    this.changed = true
  }

  /** Apaga o save inteiro, como num "novo jogo". */
  clear(): void {
    if (this.isEmpty()) return
    this.values = Object.create(null)
    this.changed = true
  }

  /** Grava agora, se algo mudou. O jogo chama sozinho; chame à mão numa cena solta. */
  flush(): void {
    if (!this.changed) return
    // Marca como gravado só depois: se o write lançar, a mudança continua marcada e não se perde.
    this.storage.write(this.values)
    this.changed = false
  }

  private isEmpty(): boolean {
    return Object.keys(this.values).length === 0
  }
}
