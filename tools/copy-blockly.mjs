import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/**
 * Põe a mídia do Blockly em `public/`, de onde o navegador a carrega.
 *
 * São os ícones e os sons que ele usa na tela. Sem a cópia local, o Blockly os busca
 * na internet, e o aplicativo tem que abrir sem ela. O código em si vem por import
 * dinâmico; só a mídia precisa de caminho.
 *
 * A pasta de destino fica fora do git; quem a produz é o `npm install`.
 */

const root = path.join(import.meta.dirname, '..')
const source = path.join(root, 'node_modules', 'blockly', 'media')
const target = path.join(root, 'public', 'blockly')
const stamp = path.join(target, 'version.txt')

function installedVersion() {
  const manifest = path.join(root, 'node_modules', 'blockly', 'package.json')
  return JSON.parse(readFileSync(manifest, 'utf8')).version
}

function copiedVersion() {
  return existsSync(stamp) ? readFileSync(stamp, 'utf8').trim() : null
}

function main() {
  if (!existsSync(source)) {
    console.error('blockly não está instalado; rode npm install antes.')
    process.exitCode = 1
    return
  }

  const version = installedVersion()
  if (copiedVersion() === version) {
    console.log(`Blockly ${version} já está em public/blockly.`)
    return
  }

  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  cpSync(source, path.join(target, 'media'), { recursive: true })

  // O carimbo por último: cópia interrompida no meio não mente na próxima execução.
  writeFileSync(stamp, `${version}\n`, 'utf8')

  console.log(`Blockly ${version} copiado para public/blockly.`)
}

main()
