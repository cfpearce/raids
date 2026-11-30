import { style } from '@vanilla-extract/css'
import { vars } from '../../utils/styles.css'

export const field = style({ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: 1 })

export const label = style({
  fontSize: vars.font.size.sm,
  fontWeight: 500,
  color: vars.color.textMedium,
})

export const control = style({
  width: '100%',
  minHeight: 32,
  padding: '5px 8px',
  border: `1px solid ${vars.color.borderInput}`,
  borderRadius: vars.radius.sm,
  background: vars.color.backgroundLightest,
  transition: 'background 0.1s',
  selectors: {
    '&:hover': { background: vars.color.backgroundLight },
    '&:focus': { background: vars.color.white, border: `1px solid ${vars.color.primary}`, outline: 'none' },
  },
})

export const textarea = style({ resize: 'vertical', lineHeight: 1.5 })

export const invalid = style({ borderColor: vars.color.danger })

export const error = style({ fontSize: vars.font.size.sm, color: vars.color.danger })

export const tip = style({ fontSize: vars.font.size.xs, color: vars.color.textLight })

export const checkbox = style({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  fontSize: vars.font.size.sm,
  color: vars.color.textDark,
  paddingTop: 24,
})

export const row = style({ display: 'flex', gap: 16, flexWrap: 'wrap' })
