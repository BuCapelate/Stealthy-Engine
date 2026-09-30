/** Um valor que cabe no save: número, texto ou verdadeiro/falso. */
export type SaveValue = number | string | boolean;
/** Quem guarda o save de verdade. A engine não sabe se é disco, memória ou outra coisa. */
export interface SaveStorage {
    /** O que estava guardado quando o jogo abriu. */
    read(): unknown;
    /**
     * Grava tudo. Chamado no máximo uma vez por quadro, e só quando algo mudou. O objeto
     * continua sendo da engine: serialize na hora, não guarde a referência. Erro que escapar
     * daqui é registrado, e a mudança continua marcada para a gravação seguinte.
     */
    write(values: Readonly<Record<string, SaveValue>>): void;
}
/**
 * O progresso do jogo, por chave. Mexer nele só marca que mudou: quem grava é o jogo,
 * uma vez por quadro, para um "guardar" dentro do update não escrever no disco a cada passo.
 */
export declare class Save {
    private values;
    private changed;
    private readonly storage;
    constructor(storage?: SaveStorage);
    /** O valor guardado na chave, ou o padrão quando não há, ou quando é de outro tipo. */
    get(key: string, fallback: number): number;
    get(key: string, fallback: string): string;
    get(key: string, fallback: boolean): boolean;
    /**
     * Guarda um valor na chave. O jogo grava sozinho, logo depois do quadro. Valor que não é
     * número finito, texto ou true/false lança erro, e dentro do Game o laço sobrevive: a falha
     * é registrada e o quadro seguinte acontece.
     */
    set(key: string, value: SaveValue): void;
    /** Há algo guardado nesta chave? */
    has(key: string): boolean;
    /** Apaga uma chave. */
    remove(key: string): void;
    /** Apaga o save inteiro, como num "novo jogo". */
    clear(): void;
    /** Grava agora, se algo mudou. O jogo chama sozinho; chame à mão numa cena solta. */
    flush(): void;
    private isEmpty;
}
