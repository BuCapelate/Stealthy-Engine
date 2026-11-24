/**
 * As peças que o usuário encaixa, no formato JSON que o Blockly entende.
 *
 * São dado, e não código: este arquivo não importa o Blockly. Quem registra as peças
 * é o editor, e quem lê o resultado é `fromWorkspace`. Assim o conjunto de blocos
 * continua testável sem tela, como o gerador.
 *
 * Os rótulos são em pt-BR porque é o que o usuário lê. Os nomes de campo são em
 * inglês porque viram chave de dado, e aparecem no arquivo salvo.
 */

/** Cor de cada família de bloco, no círculo de cores do Blockly. */
const COLOURS = {
  when: 40,
  motion: 210,
  life: 0,
  variable: 330,
  sound: 160,
  input: 120,
  save: 60,
  logic: 260,
  math: 90,
  game: 290,
  screen: 20,
  physics: 180,
  mouse: 240,
} as const

/** As peças, na ordem em que aparecem na caixa de ferramentas. */
export const BLOCK_DEFINITIONS = [
  {
    type: 'stealthy_update',
    message0: 'quando atualizar %1',
    args0: [{ type: 'input_statement', name: 'DO' }],
    colour: COLOURS.when,
    tooltip: 'Roda a cada passo do jogo, muitas vezes por segundo.',
  },
  {
    type: 'stealthy_collide',
    message0: 'quando encostar em %1 %2',
    args0: [
      { type: 'field_input', name: 'TARGET', text: '' },
      { type: 'input_statement', name: 'DO' },
    ],
    colour: COLOURS.when,
    tooltip: 'Roda ao encostar em outra entidade. Sem nome, vale para qualquer uma.',
  },
  {
    type: 'stealthy_move',
    message0: 'mover x %1 y %2',
    args0: [
      { type: 'input_value', name: 'X', check: 'Number' },
      { type: 'input_value', name: 'Y', check: 'Number' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.motion,
    tooltip: 'Move respeitando as paredes. Os valores são velocidade, em pixels por segundo.',
  },
  {
    type: 'stealthy_destroy',
    message0: 'destruir',
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.life,
    tooltip: 'Tira esta entidade do jogo.',
  },
  {
    type: 'stealthy_variable',
    message0: 'variável %1 começa em %2',
    args0: [
      { type: 'field_input', name: 'NAME', text: 'pontos' },
      { type: 'field_number', name: 'VALUE', value: 0 },
    ],
    colour: COLOURS.variable,
    tooltip: 'Cria um número que esta entidade guarda entre um passo e outro.',
  },
  {
    type: 'stealthy_set',
    message0: 'guardar %1 em %2',
    args0: [
      { type: 'input_value', name: 'VALUE', check: 'Number' },
      { type: 'field_input', name: 'NAME', text: 'pontos' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.variable,
    tooltip: 'Troca o valor guardado na variável.',
  },
  {
    type: 'stealthy_change',
    message0: 'somar %1 em %2',
    args0: [
      { type: 'input_value', name: 'BY', check: 'Number' },
      { type: 'field_input', name: 'NAME', text: 'pontos' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.variable,
    tooltip: 'Soma ao que já está guardado. Use um número negativo para tirar.',
  },
  {
    type: 'stealthy_get',
    message0: 'valor de %1',
    args0: [{ type: 'field_input', name: 'NAME', text: 'pontos' }],
    output: 'Number',
    colour: COLOURS.variable,
    tooltip: 'O número que a variável guarda agora.',
  },
  {
    type: 'stealthy_sound',
    message0: 'tocar som %1',
    args0: [{ type: 'field_input', name: 'NAME', text: 'moeda' }],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.sound,
    tooltip: 'Toca um som da pasta assets, pelo nome do arquivo sem a extensão.',
  },
  {
    type: 'stealthy_axis_speed',
    message0: 'teclado %1 / %2 × %3',
    args0: [
      { type: 'field_input', name: 'NEGATIVE', text: 'left' },
      { type: 'field_input', name: 'POSITIVE', text: 'right' },
      { type: 'field_number', name: 'SPEED', value: 80 },
    ],
    output: 'Number',
    colour: COLOURS.input,
    tooltip: 'Quanto o teclado está pedindo num eixo, multiplicado pela velocidade.',
  },
  {
    type: 'stealthy_save_set',
    message0: 'guardar no save %1 o valor %2',
    args0: [
      { type: 'field_input', name: 'KEY', text: 'recorde' },
      { type: 'input_value', name: 'VALUE', check: 'Number' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.save,
    tooltip: 'Guarda um número no save. Ele continua lá quando o jogo for aberto de novo.',
  },
  {
    type: 'stealthy_save_get',
    message0: 'valor do save %1, se não houver %2',
    args0: [
      { type: 'field_input', name: 'KEY', text: 'recorde' },
      { type: 'field_number', name: 'FALLBACK', value: 0 },
    ],
    output: 'Number',
    colour: COLOURS.save,
    tooltip: 'O número guardado no save. Enquanto não houver nada guardado, vale o outro número.',
  },
  {
    type: 'stealthy_if',
    message0: 'se %1 então %2',
    args0: [
      { type: 'input_value', name: 'IF', check: 'Boolean' },
      { type: 'input_statement', name: 'DO' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.logic,
    tooltip: 'Faz o que está dentro só quando a condição for verdadeira.',
  },
  {
    type: 'stealthy_if_else',
    message0: 'se %1 então %2 senão %3',
    args0: [
      { type: 'input_value', name: 'IF', check: 'Boolean' },
      { type: 'input_statement', name: 'DO' },
      { type: 'input_statement', name: 'ELSE' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.logic,
    tooltip: 'Faz o primeiro grupo quando a condição for verdadeira, e o segundo quando não for.',
  },
  {
    type: 'stealthy_compare',
    message0: '%1 %2 %3',
    args0: [
      { type: 'input_value', name: 'A', check: 'Number' },
      {
        type: 'field_dropdown',
        name: 'OP',
        options: [
          ['=', 'EQ'],
          ['≠', 'NEQ'],
          ['<', 'LT'],
          ['≤', 'LTE'],
          ['>', 'GT'],
          ['≥', 'GTE'],
        ],
      },
      { type: 'input_value', name: 'B', check: 'Number' },
    ],
    inputsInline: true,
    output: 'Boolean',
    colour: COLOURS.logic,
    tooltip: 'Compara dois números e diz se a comparação é verdadeira.',
  },
  {
    type: 'stealthy_logic',
    message0: '%1 %2 %3',
    args0: [
      { type: 'input_value', name: 'A', check: 'Boolean' },
      {
        type: 'field_dropdown',
        name: 'OP',
        options: [
          ['e', 'AND'],
          ['ou', 'OR'],
        ],
      },
      { type: 'input_value', name: 'B', check: 'Boolean' },
    ],
    inputsInline: true,
    output: 'Boolean',
    colour: COLOURS.logic,
    tooltip: 'Com "e", as duas condições precisam ser verdadeiras. Com "ou", basta uma.',
  },
  {
    type: 'stealthy_not',
    message0: 'não %1',
    args0: [{ type: 'input_value', name: 'BOOL', check: 'Boolean' }],
    output: 'Boolean',
    colour: COLOURS.logic,
    tooltip: 'Vira a condição do avesso: o que era verdadeiro fica falso, e o contrário.',
  },
  {
    type: 'stealthy_boolean',
    message0: '%1',
    args0: [
      {
        type: 'field_dropdown',
        name: 'BOOL',
        options: [
          ['verdadeiro', 'TRUE'],
          ['falso', 'FALSE'],
        ],
      },
    ],
    output: 'Boolean',
    colour: COLOURS.logic,
    tooltip: 'Escolha aqui "verdadeiro" ou "falso". A resposta é sempre a que você escolher.',
  },
  {
    type: 'stealthy_arithmetic',
    message0: '%1 %2 %3',
    args0: [
      { type: 'input_value', name: 'A', check: 'Number' },
      {
        type: 'field_dropdown',
        name: 'OP',
        options: [
          ['+', 'ADD'],
          ['-', 'MINUS'],
          ['×', 'MULTIPLY'],
          ['÷', 'DIVIDE'],
        ],
      },
      { type: 'input_value', name: 'B', check: 'Number' },
    ],
    inputsInline: true,
    output: 'Number',
    colour: COLOURS.math,
    tooltip: 'Soma, subtrai, multiplica ou divide dois números.',
  },
  {
    type: 'stealthy_key',
    message0: 'tecla %1 %2',
    args0: [
      { type: 'field_input', name: 'ACTION', text: 'confirmar' },
      {
        type: 'field_dropdown',
        name: 'STATE',
        options: [
          ['foi apertada', 'PRESSED'],
          ['está segurada', 'HELD'],
          ['foi solta', 'RELEASED'],
        ],
      },
    ],
    inputsInline: true,
    output: 'Boolean',
    colour: COLOURS.input,
    tooltip:
      'Pergunta por uma ação do teclado, pelo nome que ela tem no projeto.json: se acabou de ser apertada, se está segurada ou se acabou de ser solta.',
  },
  {
    type: 'stealthy_go_to_scene',
    message0: 'ir para a cena %1',
    args0: [{ type: 'field_input', name: 'SCENE', text: 'fase-2' }],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.game,
    tooltip: 'Troca para outra cena do projeto, pelo nome dela. A troca acontece no fim do passo.',
  },
  {
    type: 'stealthy_restart_scene',
    message0: 'recomeçar a cena',
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.game,
    tooltip: 'Começa a cena de agora outra vez, do zero, no fim do passo.',
  },
  {
    type: 'stealthy_quit',
    message0: 'encerrar o jogo',
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.game,
    tooltip: 'Grava o save e encerra o jogo.',
  },
  {
    type: 'stealthy_pause',
    message0: 'pausar',
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.game,
    tooltip: 'Para o jogo no fim do passo. Deixe um botão na tela com "continuar" para voltar.',
  },
  {
    type: 'stealthy_resume',
    message0: 'continuar',
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.game,
    tooltip: 'Tira o jogo da pausa.',
  },
  {
    type: 'stealthy_show_value',
    message0: 'mostrar na tela %1 = %2',
    args0: [
      { type: 'field_input', name: 'NAME', text: 'pontos' },
      { type: 'input_value', name: 'VALUE', check: 'Number' },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.screen,
    tooltip: 'Escreve na tela o nome e o número. Usando o mesmo nome, o texto é trocado em vez de repetido.',
  },
  {
    type: 'stealthy_button_click',
    message0: 'quando clicarem no botão %1 %2',
    args0: [
      { type: 'field_input', name: 'TEXT', text: 'Continuar' },
      { type: 'input_statement', name: 'DO' },
    ],
    colour: COLOURS.when,
    tooltip: 'Roda ao clicar no botão que tem esse texto, mesmo com o jogo pausado.',
  },
  {
    type: 'stealthy_touching',
    message0: 'encostou na parede %1',
    args0: [
      {
        type: 'field_dropdown',
        name: 'SIDE',
        options: [
          ['em cima', 'TOP'],
          ['embaixo', 'BOTTOM'],
          ['à esquerda', 'LEFT'],
          ['à direita', 'RIGHT'],
          ['em qualquer lado', 'ANY'],
        ],
      },
    ],
    inputsInline: true,
    output: 'Boolean',
    colour: COLOURS.logic,
    tooltip: 'Diz se, neste passo, o movimento bateu numa parede do lado escolhido.',
  },
  {
    type: 'stealthy_on_ground',
    message0: 'está no chão',
    output: 'Boolean',
    colour: COLOURS.logic,
    tooltip: 'Diz se a entidade está apoiada no chão. Só funciona com a peça "física desta entidade".',
  },
  {
    type: 'stealthy_physics',
    message0: 'física desta entidade: gravidade %1 queda máxima %2 atrito %3 quique %4',
    args0: [
      { type: 'field_number', name: 'GRAVITY', value: 900 },
      { type: 'field_number', name: 'MAX_FALL', value: 600, min: 0 },
      { type: 'field_number', name: 'FRICTION', value: 0, min: 0 },
      { type: 'field_number', name: 'BOUNCE', value: 0, min: 0, max: 1 },
    ],
    colour: COLOURS.physics,
    tooltip:
      'Liga a física: a entidade cai, bate nas paredes e desacelera. Gravidade e atrito em pixels por segundo ao quadrado, queda máxima em pixels por segundo, quique de 0 (para) a 1 (devolve tudo).',
  },
  {
    type: 'stealthy_jump',
    message0: 'pular com força %1',
    args0: [{ type: 'input_value', name: 'SPEED', check: 'Number' }],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.physics,
    tooltip: 'Dá um impulso para cima, só quando a entidade está no chão. Precisa da peça "física desta entidade".',
  },
  {
    type: 'stealthy_set_velocity',
    message0: 'velocidade %1 = %2',
    args0: [
      {
        type: 'field_dropdown',
        name: 'AXIS',
        options: [
          ['x', 'X'],
          ['y', 'Y'],
        ],
      },
      { type: 'input_value', name: 'TO', check: 'Number' },
    ],
    inputsInline: true,
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.physics,
    tooltip: 'Troca a velocidade da entidade num eixo, em pixels por segundo. Precisa da peça "física desta entidade".',
  },
  {
    type: 'stealthy_pointer',
    message0: 'ponteiro %1 %2',
    args0: [
      {
        type: 'field_dropdown',
        name: 'AXIS',
        options: [
          ['x', 'X'],
          ['y', 'Y'],
        ],
      },
      {
        type: 'field_dropdown',
        name: 'SPACE',
        options: [
          ['no mundo', 'WORLD'],
          ['na tela', 'SCREEN'],
        ],
      },
    ],
    inputsInline: true,
    output: 'Number',
    colour: COLOURS.mouse,
    tooltip: 'A posição do mouse em pixels: no mundo do jogo (muda com a câmera) ou na tela (fixa, para a HUD).',
  },
  {
    type: 'stealthy_wheel',
    message0: 'roda do mouse',
    output: 'Number',
    colour: COLOURS.mouse,
    tooltip: 'Quanto a roda girou neste passo: positivo para baixo, negativo para cima, 0 parada.',
  },
  {
    type: 'stealthy_under_pointer',
    message0: 'o ponteiro está sobre esta entidade',
    output: 'Boolean',
    colour: COLOURS.mouse,
    tooltip: 'Diz se o mouse está em cima da entidade. Para clicar nela, junte com a peça de tecla de um botão do mouse.',
  },
  {
    type: 'stealthy_set_cursor',
    message0: '%1 o cursor',
    args0: [
      {
        type: 'field_dropdown',
        name: 'VISIBLE',
        options: [
          ['mostrar', 'SHOW'],
          ['esconder', 'HIDE'],
        ],
      },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLOURS.mouse,
    tooltip: 'Mostra ou esconde a setinha do mouse sobre o jogo.',
  },
]

/** A caixa de onde se arrastam as peças, por categoria. */
export const TOOLBOX = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: 'Quando',
      colour: String(COLOURS.when),
      contents: [
        { kind: 'block', type: 'stealthy_update' },
        { kind: 'block', type: 'stealthy_collide' },
      ],
    },
    {
      kind: 'category',
      name: 'Mover',
      colour: String(COLOURS.motion),
      contents: [
        { kind: 'block', type: 'stealthy_move' },
        { kind: 'block', type: 'stealthy_axis_speed' },
        { kind: 'block', type: 'math_number' },
      ],
    },
    {
      kind: 'category',
      name: 'Vida',
      colour: String(COLOURS.life),
      contents: [{ kind: 'block', type: 'stealthy_destroy' }],
    },
    {
      kind: 'category',
      name: 'Variáveis',
      colour: String(COLOURS.variable),
      contents: [
        { kind: 'block', type: 'stealthy_variable' },
        { kind: 'block', type: 'stealthy_set' },
        { kind: 'block', type: 'stealthy_change' },
        { kind: 'block', type: 'stealthy_get' },
      ],
    },
    {
      kind: 'category',
      name: 'Lógica',
      colour: String(COLOURS.logic),
      contents: [
        { kind: 'block', type: 'stealthy_if' },
        { kind: 'block', type: 'stealthy_if_else' },
        { kind: 'block', type: 'stealthy_compare' },
        { kind: 'block', type: 'stealthy_logic' },
        { kind: 'block', type: 'stealthy_not' },
        { kind: 'block', type: 'stealthy_boolean' },
        { kind: 'block', type: 'stealthy_key' },
        { kind: 'block', type: 'stealthy_touching' },
        { kind: 'block', type: 'stealthy_on_ground' },
      ],
    },
    {
      kind: 'category',
      name: 'Contas',
      colour: String(COLOURS.math),
      contents: [
        { kind: 'block', type: 'stealthy_arithmetic' },
        { kind: 'block', type: 'math_number' },
      ],
    },
    {
      kind: 'category',
      name: 'Som',
      colour: String(COLOURS.sound),
      contents: [{ kind: 'block', type: 'stealthy_sound' }],
    },
    {
      kind: 'category',
      name: 'Save',
      colour: String(COLOURS.save),
      contents: [
        { kind: 'block', type: 'stealthy_save_set' },
        { kind: 'block', type: 'stealthy_save_get' },
      ],
    },
    {
      kind: 'category',
      name: 'Jogo',
      colour: String(COLOURS.game),
      contents: [
        { kind: 'block', type: 'stealthy_go_to_scene' },
        { kind: 'block', type: 'stealthy_restart_scene' },
        { kind: 'block', type: 'stealthy_quit' },
        { kind: 'block', type: 'stealthy_pause' },
        { kind: 'block', type: 'stealthy_resume' },
      ],
    },
    {
      kind: 'category',
      name: 'Física',
      colour: String(COLOURS.physics),
      contents: [
        { kind: 'block', type: 'stealthy_physics' },
        { kind: 'block', type: 'stealthy_jump' },
        { kind: 'block', type: 'stealthy_set_velocity' },
        { kind: 'block', type: 'math_number' },
      ],
    },
    {
      kind: 'category',
      name: 'Mouse',
      colour: String(COLOURS.mouse),
      contents: [
        { kind: 'block', type: 'stealthy_pointer' },
        { kind: 'block', type: 'stealthy_wheel' },
        { kind: 'block', type: 'stealthy_under_pointer' },
        { kind: 'block', type: 'stealthy_set_cursor' },
      ],
    },
    {
      kind: 'category',
      name: 'Tela',
      colour: String(COLOURS.screen),
      contents: [
        { kind: 'block', type: 'stealthy_show_value' },
        { kind: 'block', type: 'stealthy_button_click' },
      ],
    },
  ],
}
