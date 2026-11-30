import { style, styleVariants } from '@vanilla-extract/css'
import { vars } from '../../utils/styles.css'

export const base = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  height: 32,
  padding: '0 12px',
  border: 'none',
  borderRadius: vars.radius.sm,
  fontSize: vars.font.size.md,
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'background 0.1s',
  selectors: {
    '&:disabled': { opacity: 0.6, cursor: 'default' },
    '&:focus-visible': { outline: `2px solid ${vars.color.primary}`, outlineOffset: 1 },
  },
})

export const variant = styleVariants({
  primary: {
    background: vars.color.primary,
    color: vars.color.white,
    selectors: { '&:not(:disabled):hover': { background: vars.color.primaryHover } },
  },
  secondary: {
    background: vars.color.backgroundLight,
    color: vars.color.textDark,
    selectors: { '&:not(:disabled):hover': { background: vars.color.backgroundMedium } },
  },
  empty: {
    background: 'transparent',
    color: vars.color.textDark,
    selectors: { '&:not(:disabled):hover': { background: vars.color.backgroundLight } },
  },
  danger: {
    background: vars.color.danger,
    color: vars.color.white,
    selectors: { '&:not(:disabled):hover': { filter: 'brightness(0.9)' } },
  },
})

export const small = style({ height: 26, padding: '0 8px', fontSize: vars.font.size.sm })
