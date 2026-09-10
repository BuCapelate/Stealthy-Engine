/**
 * A regra de nome de arquivo do projeto, num lugar so.
 *
 * Existe aqui, em CommonJS, porque os dois lados precisam dela: o leitor de projeto
 * em app/project/validate.ts, que quer recusar cedo e com o caminho do JSON no erro,
 * e a cerca em electron/project-access.cjs, que e a ultima defesa antes do disco.
 * Duas copias divergiam: um nome como "NUL" passava na validacao e so era recusado
 * na hora de gravar, com mensagem de outra camada e so no Windows.
 *
 * A regra nao depende da plataforma. Um jogo feito no Linux e exportado para Windows,
 * entao aceitar um nome que so quebra la seria empurrar o problema para o usuario final.
 */

/** Separador de pasta e o que o Windows recusa em nome de arquivo. */
const FORBIDDEN_CHARS = /[\\/:*?"<>|]/

/** Controle, delete, e as marcas que invertem a direcao do texto e disfarcam o nome. */
const INVISIBLE_CHARS = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/

/** Nomes que o Windows resolve como dispositivo, com ou sem extensao. */
const WINDOWS_DEVICES = /^(con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(\.|$)/i

/**
 * Diz por que um nome nao serve, em pt-BR, ou null quando ele serve.
 * Recebe um segmento, nunca um caminho inteiro.
 */
function unsafeReason(name) {
  if (typeof name !== 'string' || name === '') {
    return 'está vazio'
  }
  if (FORBIDDEN_CHARS.test(name)) {
    return 'tem caractere que não vale em nome de arquivo, como barra, dois-pontos ou asterisco'
  }
  if (INVISIBLE_CHARS.test(name)) {
    return 'tem caractere invisível'
  }
  if (/^\.+$/.test(name)) {
    return 'é só ponto'
  }
  if (/^[ .]|[ .]$/.test(name)) {
    return 'começa ou termina em ponto ou espaço, o que cria um segundo nome para o mesmo arquivo'
  }
  if (WINDOWS_DEVICES.test(name)) {
    return 'é um nome que o Windows reserva para dispositivo'
  }
  return null
}

module.exports = { unsafeReason }
