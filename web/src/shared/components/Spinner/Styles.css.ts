import { keyframes, style } from '@vanilla-extract/css'
import { vars } from '../../utils/styles.css'

const spin = keyframes({ to: { transform: 'rotate(360deg)' } })

export const wrap = style({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: 24,
  color: vars.color.textMedium,
})

export const spinner = style({
  width: 16,
  height: 16,
  border: `2px solid ${vars.color.backgroundMedium}`,
  borderTopColor: vars.color.primary,
  borderRadius: '50%',
  animation: `${spin} 0.7s linear infinite`,
})
