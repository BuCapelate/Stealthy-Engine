/**
 * Os sons do jogo. Chama-se Sound e não Audio de propósito: Audio já é um nome
 * do navegador, e sombreá-lo dentro do código de quem usa a engine confunde.
 */
export declare class Sound {
    /** Volume geral, de 0 a 1. Multiplica o volume de cada som. */
    volume: number;
    private clips;
    private voices;
    private music;
    /** Guarda um efeito sob um nome curto, para tocar depois sem pensar em caminho. */
    load(name: string, url: string): void;
    /** Toca um efeito já carregado. Vários ao mesmo tempo não se atrapalham. */
    play(name: string, volume?: number): void;
    /** Toca uma música em laço, trocando a que estiver tocando. */
    playMusic(url: string, volume?: number): void;
    /** Para a música, se houver alguma tocando. */
    stopMusic(): void;
    /** Cala a música e os efeitos que ainda soam, mas mantém os sons carregados para tocar de novo. */
    silence(): void;
    /** Cala tudo: música, efeitos ainda soando, e esquece os carregados. */
    stopAll(): void;
}
