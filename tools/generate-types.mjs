import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Gera as declarações da engine que alimentam o autocomplete do editor de código.
 *
 * O Monaco registra estes arquivos como se fossem `node_modules/stealthy/`, e é por
 * isso que o `import { Entity } from 'stealthy'` do usuário completa e acusa erro de
 * tipo. O JSDoc em pt-BR de cada símbolo vem junto: é o texto que aparece na dica.
 *
 * Arquivo gerado envelhece calado, então `--check` refaz tudo num diretório
 * temporário e compara. É o que o gate roda: mudar a API sem regerar vira erro no
 * pre-commit, em vez de autocomplete mentindo semanas depois.
 */

const root = path.join(import.meta.dirname, '..')
const target = path.join(root, 'public', 'types', 'stealthy')
const MANIFEST = 'manifest.json'

/** Roda o compilador oficial, emitindo só as declarações. */
function emit(into) {
  const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  execFileSync(process.execPath, [tsc, '-p', 'tsconfig.types.json', '--outDir', into], {
    cwd: root,
    stdio: 'inherit',
  })
}

/**
 * O conteúdo de cada `.d.ts` do diretório, indexado pelo nome.
 *
 * Só o nível de cima, e subpasta é erro alto de propósito: `engine/` é plano hoje, e
 * no dia em que deixar de ser, uma declaração fora do manifesto passaria despercebida
 * pela conferência e sumiria do autocomplete, com o gate verde.
 */
function declarationsIn(folder) {
  const files = {}

  for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (entry.isDirectory()) {
      throw new Error(
        `A engine ganhou a subpasta "${entry.name}". Ensine este gerador a descer nela antes de seguir.`,
      )
    }
    if (entry.name.endsWith('.d.ts')) {
      files[entry.name] = readFileSync(path.join(folder, entry.name), 'utf8')
    }
  }

  return files
}

/** A lista que o editor busca para saber o que registrar. */
function manifestFor(files) {
  return `${JSON.stringify({ files: Object.keys(files) }, null, 2)}\n`
}

function generate() {
  rmSync(target, { recursive: true, force: true })
  emit(target)

  const files = declarationsIn(target)
  writeFileSync(path.join(target, MANIFEST), manifestFor(files), 'utf8')

  console.log(`${Object.keys(files).length} declarações em public/types/stealthy.`)
}

function check() {
  if (!existsSync(target)) {
    console.error('As declarações da engine não existem. Rode `npm run types`.')
    process.exitCode = 1
    return
  }

  const temporary = mkdtempSync(path.join(os.tmpdir(), 'stealthy-types-'))

  try {
    emit(temporary)

    const fresh = declarationsIn(temporary)
    const saved = declarationsIn(target)

    const names = [...new Set([...Object.keys(fresh), ...Object.keys(saved)])].sort()
    const stale = names.filter((name) => fresh[name] !== saved[name])

    const savedManifest = readFileSync(path.join(target, MANIFEST), 'utf8')
    if (savedManifest !== manifestFor(fresh)) stale.push(MANIFEST)

    if (stale.length > 0) {
      console.error('Os tipos da engine estão desatualizados:')
      for (const name of stale) console.error(`  ${name}`)
      console.error('Rode `npm run types` e inclua o resultado no commit.')
      process.exitCode = 1
      return
    }

    console.log(`Tipos da engine em dia: ${names.length} declarações.`)
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}

if (process.argv.includes('--check')) check()
else generate()
