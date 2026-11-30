import clsx from 'clsx'
import type { ButtonHTMLAttributes } from 'react'
import * as S from './Styles.css'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof S.variant
  small?: boolean
  isWorking?: boolean
}

export function Button({ variant = 'secondary', small, isWorking, className, children, disabled, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={clsx(S.base, S.variant[variant], small && S.small, className)}
      disabled={disabled || isWorking}
      {...rest}
    >
      {isWorking ? 'Working…' : children}
    </button>
  )
}
