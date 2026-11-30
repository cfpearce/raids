import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import * as S from './Styles.css'

interface Props {
  onClose: () => void
  width?: number
  children: ReactNode
}

export function Modal({ onClose, width, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return createPortal(
    <div className={S.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={S.dialog} style={width ? { maxWidth: width } : undefined} role="dialog" aria-modal>
        <button className={S.close} onClick={onClose} aria-label="Close">×</button>
        {children}
      </div>
    </div>,
    document.body,
  )
}
