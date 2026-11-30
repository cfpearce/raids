import { style } from '@vanilla-extract/css'
import { mixin, vars } from '../../utils/styles.css'

export const overlay = style({
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'flex-start',
  padding: '48px 16px',
  background: vars.color.overlay,
  ...mixin.scrollable,
})

export const dialog = style({
  position: 'relative',
  width: '100%',
  maxWidth: 640,
  padding: '24px 28px 20px',
  borderRadius: vars.radius.md,
  background: vars.color.white,
  boxShadow: vars.shadow.modal,
})

export const close = style({
  position: 'absolute',
  top: 12,
  right: 12,
  width: 32,
  height: 32,
  border: 'none',
  borderRadius: vars.radius.sm,
  background: 'transparent',
  color: vars.color.textMedium,
  fontSize: 20,
  ...mixin.clickable,
  selectors: { '&:hover': { background: vars.color.backgroundLight } },
})
