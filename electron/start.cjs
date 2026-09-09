const { spawn } = require('node:child_process')
const http = require('node:http')
const path = require('node:path')

const root = path.join(__dirname, '..')
const host = '127.0.0.1'
const port = 3000
const appUrl = `http://${host}:${port}`
const isWindows = process.platform === 'win32'
const electronCommand = path.join(root, 'node_modules', '.bin', isWindows ? 'electron.cmd' : 'electron')

let nextProcess
let electronProcess

function waitForNext(retries = 60) {
  return new Promise((resolve, reject) => {
    const request = http.get(appUrl, (response) => {
      response.resume()
      resolve()
    })

    request.on('error', () => {
      if (retries <= 0) {
        reject(new Error('Next.js nao respondeu em tempo.'))
        return
      }
      setTimeout(() => {
        waitForNext(retries - 1).then(resolve).catch(reject)
      }, 1000)
    })
  })
}

function stopAll() {
  if (electronProcess && !electronProcess.killed) {
    electronProcess.kill()
  }
  if (nextProcess && !nextProcess.killed) {
    nextProcess.kill()
  }
}

function spawnProcess(command, args, options) {
  const child = spawn(command, args, { ...options, shell: isWindows })
  child.on('error', (error) => {
    console.error(`Falha ao iniciar "${command}": ${error.message}`)
  })
  return child
}

async function start() {
  console.log('Iniciando Next.js...')

  nextProcess = spawnProcess('npm', ['run', 'dev', '--', '--hostname', host, '--port', String(port)], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  })

  nextProcess.on('exit', (code) => {
    if (!electronProcess) {
      console.error(`Next.js encerrou antes do Electron abrir. Codigo: ${code}`)
    }
  })

  await waitForNext()

  console.log('Abrindo janela Electron...')

  electronProcess = spawnProcess(electronCommand, ['electron/main.cjs'], {
    cwd: root,
    env: { ...process.env, NEXT_DEV_SERVER_URL: appUrl },
    stdio: 'inherit',
  })

  electronProcess.on('exit', () => {
    stopAll()
  })
}

process.on('SIGINT', stopAll)
process.on('SIGTERM', stopAll)

start().catch((error) => {
  console.error(error.message)
  stopAll()
  process.exit(1)
})
