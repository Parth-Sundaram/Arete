import { useEffect, ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  widthClass?: string
}

export default function Modal({ title, onClose, children, footer, widthClass = 'max-w-2xl' }: Props) {
  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(14, 17, 22, 0.5)' }}
      onClick={onClose}
    >
      <div
        className={`w-full ${widthClass} rounded-xl shadow-xl flex flex-col max-h-[90vh]`}
        style={{ background: 'var(--paper)', border: '1px solid var(--rule)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--rule)' }}
        >
          <h2 className="font-serif text-lg font-medium" style={{ color: 'var(--ink)' }}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm w-8 h-8 rounded flex items-center justify-center"
            style={{ color: 'var(--fog)', border: '1px solid var(--rule)' }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">{children}</div>

        {/* Footer */}
        {footer && (
          <div
            className="px-5 py-4 border-t flex items-center justify-end gap-2"
            style={{ borderColor: 'var(--rule)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
