import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/**
 * Monta `dist/engine-packager/`, o kit com que a engine instalada gera o jogo pronto sem
 * internet: a árvore do electron-builder, os zips do Electron de cada alvo, o cache do NSIS
 * e do 7-Zip e o código que roda o empacotamento. É feito na máquina de quem empacota a
 * engine, que é a que tem rede; a engine instalada só lê o resultado.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const KIT_NAME = 'engine-packager'
const ELECTRON_TARGETS = [
  { platform: 'win32', arch: 'x64' },
  { platform: 'linux', arch: 'x64' },
]
const EB_CACHE_ENTRIES = ['7zip@1.0.0', 'nsis-3.0.4.1', 'nsis-resources-3.4.1']

/** Mesma estrutura de pastas do repositório, porque o código copiado importa por caminho relativo. */
export const KIT_CODE = [
  'tools/package-game.mjs',
  'tools/game-packaging.mjs',
  'tools/game-identity.mjs',
  'tools/linux-executable-bit.mjs',
  'electron/safe-name.cjs',
  'electron/game-app-id.cjs',
  'app/project/layout.json',
]

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

/** Acha o pacote `name` como o Node acha: sobe as pastas `node_modules` a partir de `fromDir`, sem passar de `root`. */
function resolvePackage(root, fromDir, name) {
  let dir = fromDir
  for (;;) {
    const candidate = path.join(dir, 'node_modules', name)
    if (existsSync(path.join(candidate, 'package.json'))) return candidate
    if (dir === root) return null
    const parent = path.dirname(dir)
    if (parent === dir || !parent.startsWith(root)) return null
    dir = parent
  }
}

/**
 * As pastas de pacote da árvore de produção de `name`: `dependencies` e `optionalDependencies`
 * de cada `package.json`, transitivamente. Dependência opcional que não está instalada é
 * pulada; a obrigatória que falta é erro.
 */
export function productionTree(root, name) {
  const first = resolvePackage(root, root, name)
  if (!first) throw new Error(`O pacote ${name} não está em ${path.join(root, 'node_modules')}. Rode npm install.`)

  const seen = new Set()
  const queue = [first]
  while (queue.length > 0) {
    const dir = queue.pop()
    if (seen.has(dir)) continue
    seen.add(dir)

    const manifest = readJson(path.join(dir, 'package.json'))
    const required = Object.keys(manifest.dependencies ?? {})
    const optional = Object.keys(manifest.optionalDependencies ?? {})
    for (const dependency of [...required, ...optional]) {
      const found = resolvePackage(root, dir, dependency)
      if (found) queue.push(found)
      else if (required.includes(dependency)) {
        throw new Error(`${manifest.name} depende de ${dependency}, que não está instalado. Rode npm install.`)
      }
    }
  }
  return [...seen]
}

function copyProductionTree(root, kit) {
  for (const dir of productionTree(root, 'electron-builder')) {
    cpSync(dir, path.join(kit, path.relative(root, dir)), {
      recursive: true,
      filter: (source) => path.relative(dir, source) !== 'node_modules',
    })
  }
}

async function copyElectronZips(root, kit) {
  const getEntry = path.join(root, 'node_modules', '@electron', 'get', 'dist', 'index.js')
  if (!existsSync(getEntry)) {
    throw new Error('O @electron/get não está em node_modules/@electron/get. Ele vem junto com o electron: rode npm install.')
  }
  const { downloadArtifact } = await import(pathToFileURL(getEntry).href)
  const { version } = readJson(path.join(root, 'node_modules', 'electron', 'package.json'))

  mkdirSync(path.join(kit, 'electron-dist'), { recursive: true })
  for (const { platform, arch } of ELECTRON_TARGETS) {
    const zip = await downloadArtifact({ version, artifactName: 'electron', platform, arch })
    cpSync(zip, path.join(kit, 'electron-dist', `electron-v${version}-${platform}-${arch}.zip`))
  }
}

async function fillBuilderCache(root, kit) {
  const cache = path.join(kit, 'eb-cache')
  mkdirSync(cache, { recursive: true })
  // O electron-builder lê esta variável ao carregar, então ela vem antes do require.
  process.env.ELECTRON_BUILDER_CACHE = cache

  const require = createRequire(path.join(root, 'package.json'))
  const { getPath7za } = require('app-builder-lib/out/toolsets/7zip.js')
  const { getMakeNsisPath, getNsisElevatePath, getNsisPluginsPath } = require('app-builder-lib/out/toolsets/windows.js')
  await getPath7za()
  await getMakeNsisPath(undefined)
  await getNsisElevatePath(undefined)
  await getNsisPluginsPath(undefined)

  const present = readdirSync(cache)
  for (const entry of EB_CACHE_ENTRIES) {
    if (!present.includes(entry)) throw new Error(`O cache do electron-builder ficou sem ${entry}.`)
  }
}

/** Arquivos do repositório que um padrão do `files` do bloco `build` casa; só aceita `*` no nome do arquivo. */
function matchFiles(root, pattern) {
  const directory = path.posix.dirname(pattern)
  const base = path.posix.basename(pattern)
  if (!base.includes('*')) return [pattern]
  const source = base
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  const matcher = new RegExp(`^${source}$`)
  return readdirSync(path.join(root, directory))
    .filter((file) => matcher.test(file))
    .map((file) => path.posix.join(directory, file))
}

function copyAppFiles(root, kit, build) {
  const patterns = build.files.filter((pattern) => !pattern.startsWith('!'))
  for (const relative of patterns.flatMap((pattern) => matchFiles(root, pattern))) {
    cpSync(path.join(root, relative), path.join(kit, 'app-files', relative))
  }
}

function copyKitCode(root, kit) {
  for (const relative of KIT_CODE) {
    cpSync(path.join(root, relative), path.join(kit, relative))
  }
}

export async function prepare(root = ROOT) {
  const kit = path.join(root, 'dist', KIT_NAME)
  rmSync(kit, { recursive: true, force: true })
  mkdirSync(kit, { recursive: true })

  const { build } = readJson(path.join(root, 'package.json'))
  copyProductionTree(root, kit)
  await copyElectronZips(root, kit)
  await fillBuilderCache(root, kit)
  copyAppFiles(root, kit, build)
  writeFileSync(path.join(kit, 'game-builder.json'), `${JSON.stringify(build, null, 2)}\n`)
  copyKitCode(root, kit)
  return kit
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  prepare().then(
    (kit) => console.log(`Kit montado em ${kit}`),
    (error) => {
      console.error(error.message)
      process.exitCode = 1
    },
  )
}
