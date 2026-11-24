/**
 * O que um script em blocos é, como dado.
 *
 * Este modelo existe separado do Blockly de propósito, pela mesma razão que a engine
 * existe separada do React: o gerador trabalha sobre dado, e dá para testá-lo sem
 * arrastar nada na tela. O Blockly entra depois, só para desenhar e editar isto.
 */

/** Operador de conta, guardado como o símbolo que o TypeScript gerado usa. */
export type ArithmeticOperator = '+' | '-' | '*' | '/'

/** Operador de comparação, guardado como o símbolo que o TypeScript gerado usa. */
export type ComparisonOperator = '===' | '!==' | '<' | '<=' | '>' | '>='

/** Operador que junta duas condições, guardado como o símbolo do TypeScript. */
export type LogicOperator = '&&' | '||'

/** Um valor que um bloco produz, para encaixar no buraco de outro. Sempre um número. */
export type Value =
  | { kind: 'number'; value: number }
  | { kind: 'variable'; name: string }
  /** Quanto o teclado está pedindo num eixo: -1, 0 ou 1. */
  | { kind: 'axis'; negative: string; positive: string }
  | { kind: 'multiply'; left: Value; right: Value }
  /** Conta de dois números: soma, subtração, multiplicação ou divisão. */
  | { kind: 'arithmetic'; operator: ArithmeticOperator; left: Value; right: Value }
  /** O número guardado no save, ou `fallback` quando ainda não há. */
  | { kind: 'saveGet'; key: string; fallback: number }
  /** Posição do ponteiro em um eixo, no mundo do jogo ou na tela. */
  | { kind: 'pointer'; axis: 'x' | 'y'; space: 'world' | 'screen' }
  /** Quanto a roda do mouse girou neste passo: -1, 0 ou 1. */
  | { kind: 'wheel' }

/** Em que momento a tecla conta: no passo em que desce, enquanto segura, ou no passo em que sobe. */
export type KeyState = 'pressed' | 'held' | 'released'

/** O lado de onde a parede encosta, ou `any` para qualquer um. */
export type ContactSide = 'top' | 'bottom' | 'left' | 'right' | 'any'

/** Uma pergunta de sim ou não, para encaixar no buraco de um `if` ou de outra condição. */
export type Condition =
  /** Compara dois números. */
  | { kind: 'compare'; operator: ComparisonOperator; left: Value; right: Value }
  /** Verdadeiro quando as duas (`&&`) ou pelo menos uma (`||`) das condições for verdadeira. */
  | { kind: 'logic'; operator: LogicOperator; left: Condition; right: Condition }
  /** O contrário da condição de dentro. */
  | { kind: 'not'; operand: Condition }
  /** Sempre verdadeiro ou sempre falso. */
  | { kind: 'boolean'; value: boolean }
  /** A tecla (pelo nome da ação) no estado pedido. */
  | { kind: 'key'; action: string; state: KeyState }
  /** Verdadeiro quando o corpo encostou numa parede do lado pedido neste passo; `any` vale qualquer lado. */
  | { kind: 'touching'; side: ContactSide }
  /** Verdadeiro quando a entidade com física está apoiada no chão. */
  | { kind: 'onGround' }
  /** Verdadeiro quando o ponteiro está sobre esta entidade. */
  | { kind: 'underPointer' }

/** Uma ação, das que se empilham dentro de um gancho. */
export type Statement =
  /** Move respeitando as paredes. Os valores são velocidade, em pixels por segundo. */
  | { kind: 'move'; x: Value; y: Value }
  | { kind: 'destroy' }
  | { kind: 'setVariable'; name: string; to: Value }
  | { kind: 'changeVariable'; name: string; by: Value }
  | { kind: 'playSound'; name: string }
  /** Guarda um número no save, que sobrevive a fechar o jogo. */
  | { kind: 'saveSet'; key: string; value: Value }
  /** Troca para a cena de nome `scene`. */
  | { kind: 'goToScene'; scene: string }
  /** Recomeça a cena de agora. */
  | { kind: 'restartScene' }
  /** Encerra o jogo. */
  | { kind: 'quit' }
  /** Pausa o jogo. */
  | { kind: 'pause' }
  /** Tira o jogo da pausa. */
  | { kind: 'resume' }
  /** Mostra na tela, num rótulo de nome `name`, o número `value`, e o mantém atualizado. */
  | { kind: 'showValue'; name: string; value: Value }
  /** Pula com a força `speed`, só do chão. Pede o chapéu de física no script. */
  | { kind: 'jump'; speed: Value }
  /** Fixa a velocidade da entidade com física num eixo. Pede o chapéu de física no script. */
  | { kind: 'setVelocity'; axis: 'x' | 'y'; to: Value }
  /** Mostra ou esconde o cursor do mouse sobre o jogo. */
  | { kind: 'setCursor'; visible: boolean }
  /** Roda `body` quando a condição vale e `otherwise` quando não; qualquer um pode ser vazio. */
  | { kind: 'if'; condition: Condition; body: Statement[]; otherwise: Statement[] }

/** Onde uma pilha de blocos se encaixa. */
export type Handler =
  /** Roda a cada passo do jogo. */
  | { kind: 'update'; body: Statement[] }
  /** Roda ao encostar em alguém. `target` limita a quem, pelo nome do outro script. */
  | { kind: 'collide'; target: string | null; body: Statement[] }
  /** Roda ao clicarem no botão da tela que tem o texto `text`. */
  | { kind: 'buttonClick'; text: string; body: Statement[] }
  /** Dá física à entidade: gravidade, queda máxima, atrito e quique. Números fixos, sem corpo. */
  | { kind: 'physics'; gravity: number; maxFall: number; friction: number; bounce: number }

/** Um número que a entidade guarda entre um passo e outro. */
export interface Variable {
  name: string
  value: number
}

/** Um script inteiro, montado em blocos. Vira uma classe de entidade. */
export interface BlockScript {
  /** Nome da classe gerada, e do arquivo. */
  name: string
  variables: Variable[]
  handlers: Handler[]
}
