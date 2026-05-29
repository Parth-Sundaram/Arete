const MOODS = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Meh' },
  { value: 3, label: 'OK' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
]

interface Props {
  value: number | null
  onChange: (v: number) => void
}

export default function MoodPicker({ value, onChange }: Props) {
  return (
    <div className="flex gap-2">
      {MOODS.map((m) => {
        const active = value === m.value
        return (
          <button
            key={m.value}
            type="button"
            onClick={() => onChange(m.value)}
            className="flex-1 py-2 rounded text-xs font-medium transition-all"
            style={{
              background: active ? 'var(--ember)' : 'var(--bone)',
              color: active ? 'var(--paper)' : 'var(--fog)',
              border: `1px solid ${active ? 'var(--ember)' : 'var(--rule)'}`,
            }}
          >
            {m.value}
            <span className="block text-[9px] mt-0.5 font-normal">{m.label}</span>
          </button>
        )
      })}
    </div>
  )
}
