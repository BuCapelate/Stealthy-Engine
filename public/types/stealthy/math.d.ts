/** Anda `delta` de `current` na direção de `target`, sem passar dele. */
export declare function approach(current: number, target: number, delta: number): number;
/** Prende `value` entre `min` e `max`. */
export declare function clamp(value: number, min: number, max: number): number;
/** Interpola de `from` a `to` por `t`, sem prender `t` entre 0 e 1. */
export declare function lerp(from: number, to: number, t: number): number;
