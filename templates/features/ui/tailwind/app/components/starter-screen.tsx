import { useState } from 'react'

import { cn } from '~/lib/utils'

export function StarterScreen() {
  const [dark, setDark] = useState(false)

  return (
    <main
      className={cn(
        'min-h-screen px-6 py-16',
        dark ? 'bg-zinc-950 text-zinc-100' : 'bg-white text-zinc-900'
      )}
    >
      <div className={cn('mx-auto max-w-3xl')}>
        <div className={cn('mb-12 flex items-center justify-between gap-4')}>
          <span className={cn('text-sm font-medium')}>Your new workspace</span>
          <button
            type="button"
            className={cn(
              'rounded-lg border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-4'
            )}
            aria-pressed={dark}
            onClick={() => setDark((value) => !value)}
          >
            Dark theme
          </button>
        </div>
        <h1 className={cn('text-4xl font-semibold tracking-tight')}>Make something useful.</h1>
        <p className={cn('mt-4 text-lg', dark ? 'text-zinc-400' : 'text-zinc-600')}>
          A simple starting point, ready for your first feature.
        </p>
        <section
          className={cn(
            'mt-10 rounded-xl border p-6',
            dark ? 'border-zinc-800' : 'border-zinc-200'
          )}
        >
          <h2 className={cn('text-lg font-semibold')}>Start small</h2>
          <p className={cn('mt-3', dark ? 'text-zinc-400' : 'text-zinc-600')}>
            Choose one useful interaction, build it, and make it your own. Your workspace is ready.
          </p>
        </section>
      </div>
    </main>
  )
}
