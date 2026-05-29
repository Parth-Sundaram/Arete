interface Props {
  value: string
  onChange: (v: string) => void
  max?: string
  className?: string
}

export default function DateInput({ value, onChange, max, className = '' }: Props) {
  return (
    <input
      type="date"
      value={value}
      max={max}
      onChange={e => onChange(e.target.value)}
      className={`date-input-styled ${className}`}
    />
  )
}
