import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-neutral-950 text-neutral-100">
      <h1 className="text-4xl font-semibold tracking-tight">Stealthy Engine</h1>
      <p className="text-neutral-400">Fase 1: o núcleo da engine já roda.</p>

      <Link
        href="/exemplo"
        className="mt-2 rounded bg-emerald-500 px-4 py-2 font-medium text-neutral-950 hover:bg-emerald-400"
      >
        Abrir o Pega-moedas
      </Link>
    </main>
  )
}
