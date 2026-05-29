import { useState, useRef, useCallback } from 'react'
import { searchUSDA } from '@/lib/api'
import type { USDASearchResult } from '@/types'

interface Props {
  onPick: (food: USDASearchResult) => void
  placeholder?: string
  autoFocus?: boolean
}

export default function USDAPicker({ onPick, placeholder = 'Search USDA database…', autoFocus }: Props) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<USDASearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reqIdRef = useRef(0)

  const search = useCallback(async (q: string) => {
    const myReqId = ++reqIdRef.current
    if (!q.trim()) { setResults([]); setSearching(false); return }
    setSearching(true)
    const res = await searchUSDA(q)
    // Only apply results if this is still the latest request
    if (myReqId === reqIdRef.current) {
      setResults(res)
      setSearching(false)
    }
  }, [])

  function handleInput(val: string) {
    setQuery(val)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(val), 350)
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault()
      handlePick(results[0])
    }
  }

  function handlePick(r: USDASearchResult) {
    onPick(r)
    setQuery('')
    setResults([])
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <input
          type="text"
          className="field-input pr-8"
          placeholder={placeholder}
          value={query}
          onChange={e => handleInput(e.target.value)}
          onKeyDown={handleKey}
          autoFocus={autoFocus}
        />
        {searching && (
          <span
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs"
            style={{ color: 'var(--fog)' }}
          >
            …
          </span>
        )}
      </div>

      {results.length > 0 && (
        <div
          className="border rounded-lg overflow-hidden max-h-72 overflow-y-auto"
          style={{ borderColor: 'var(--rule)', background: 'var(--bone)' }}
        >
          {results.slice(0, 25).map(r => (
            <button
              key={r.fdc_id}
              type="button"
              onClick={() => handlePick(r)}
              className="w-full text-left px-3 py-2.5 flex justify-between items-center gap-3 transition-colors border-b last:border-b-0"
              style={{ borderColor: 'var(--rule)' }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>
                  {r.name}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--fog)' }}>
                  {r.brand ? `${r.brand} · ` : ''}{r.data_type}
                </div>
              </div>
              <div
                className="text-xs font-mono whitespace-nowrap"
                style={{ color: 'var(--fog)' }}
              >
                {Math.round(r.calories_100g)} kcal/100g
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
