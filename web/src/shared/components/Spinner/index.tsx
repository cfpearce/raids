import * as S from './Styles.css'

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className={S.wrap} role="status">
      <span className={S.spinner} />
      {label}
    </div>
  )
}
