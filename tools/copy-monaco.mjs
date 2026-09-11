import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/**
 * Põe o Monaco em `public/`, de onde o navegador e o Electron o carregam.
 *
 * Cópia local, e não CDN, porque o aplicativo tem que abrir sem internet. E cópia,
 * e não import, porque o Monaco carrega os próprios workers por caminho: deixar isso
 * a cargo do empacotador é onde Monaco e Next costumam brigar.
 *
 * A pasta de destino fica fora do git; quem a produz é o `npm install`.
 */

const root = path.join(import.meta.dirname, '..')
const source = path.join(root, 'node_modules', 'monaco-editor', 'min', 'vs')
const target = path.join(root, 'public', 'monaco')
const stamp = path.join(target, 'version.txt')

function installedVersion() {
  const manifest = path.join(root, 'node_modules', 'monaco-editor', 'package.json')
  return JSON.parse(readFileSync(manifest, 'utf8')).version
}

function copiedVersion() {
  return existsSync(stamp) ? readFileSync(stamp, 'utf8').trim() : null
}

function main() {
  if (!existsSync(source)) {
    console.error('monaco-editor não está instalado; rode npm install antes.')
    process.exitCode = 1
    return
  }

  const version = installedVersion()
  if (copiedVersion() === version) {
    console.log(`Monaco ${version} já está em public/monaco.`)
    return
  }

  // Apaga antes: o Monaco nomeia arquivo com hash, e sobrepor deixaria lixo da
  // versão anterior para sempre.
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  cpSync(source, path.join(target, 'vs'), { recursive: true })
  writeFileSync(stamp, `${version}\n`, 'utf8')

  console.log(`Monaco ${version} copiado para public/monaco.`)
}

main()
