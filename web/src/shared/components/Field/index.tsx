// Thin, react-hook-form friendly wrappers. Each forwards its ref (React 19 passes `ref` as a
// prop), so `{...register('title')}` just works.
import clsx from 'clsx'
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import * as S from './Styles.css'

interface Wrap {
  label: string
  error?: string
  tip?: string
}

function Shell({ label, error, tip, children }: Wrap & { children: ReactNode }) {
  return (
    <label className={S.field}>
      <span className={S.label}>{label}</span>
      {children}
      {error ? <span className={S.error}>{error}</span> : tip && <span className={S.tip}>{tip}</span>}
    </label>
  )
}

export function Input({ label, error, tip, className, ...rest }: Wrap & InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  return (
    <Shell label={label} error={error} tip={tip}>
      <input className={clsx(S.control, error && S.invalid, className)} aria-invalid={!!error} {...rest} />
    </Shell>
  )
}

export function Textarea({ label, error, tip, className, ...rest }: Wrap & TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: React.Ref<HTMLTextAreaElement> }) {
  return (
    <Shell label={label} error={error} tip={tip}>
      <textarea className={clsx(S.control, S.textarea, error && S.invalid, className)} aria-invalid={!!error} {...rest} />
    </Shell>
  )
}

export function Select({
  label,
  error,
  tip,
  options,
  className,
  ...rest
}: Wrap & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[]; ref?: React.Ref<HTMLSelectElement> }) {
  return (
    <Shell label={label} error={error} tip={tip}>
      <select className={clsx(S.control, error && S.invalid, className)} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </Shell>
  )
}

export function Checkbox({ label, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> }) {
  return (
    <label className={S.checkbox}>
      <input type="checkbox" {...rest} />
      {label}
    </label>
  )
}

export const FieldRow = ({ children }: { children: ReactNode }) => <div className={S.row}>{children}</div>
