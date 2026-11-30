import { style } from '@vanilla-extract/css'
import { mixin, vars } from '../../shared/utils/styles.css'

export const sidebar = style({
  display: 'flex',
  flexDirection: 'column',
  width: 230,
  flexShrink: 0,
  padding: '20px 12px',
  background: vars.color.backgroundLightest,
  borderRight: `1px solid ${vars.color.borderLight}`,
  ...mixin.scrollable,
})

export const brand = style({
  padding: '0 8px 20px',
  fontSize: vars.font.size.lg,
  fontWeight: 600,
  color: vars.color.textDarkest,
})

export const sectionTitle = style({
  padding: '0 8px 6px',
  fontSize: vars.font.size.xs,
  fontWeight: 700,
  textTransform: 'uppercase',
  color: vars.color.textLight,
})

export const link = style({
  display: 'block',
  padding: '7px 8px',
  borderRadius: vars.radius.sm,
  color: vars.color.textDark,
  ...mixin.truncate,
  selectors: {
    '&:hover': { background: vars.color.backgroundLight, textDecoration: 'none' },
  },
})

export const linkActive = style([
  link,
  { background: vars.color.backgroundLight, color: vars.color.primary, fontWeight: 500 },
])

export const addButton = style({ marginTop: 6, alignSelf: 'flex-start' })

export const addForm = style({ display: 'flex', gap: 6, marginTop: 6 })

export const addInput = style({
  flex: 1,
  minWidth: 0,
  height: 26,
  padding: '0 6px',
  border: `1px solid ${vars.color.primary}`,
  borderRadius: vars.radius.sm,
  outline: 'none',
})

export const error = style({ padding: '4px 8px', fontSize: vars.font.size.sm, color: vars.color.danger })

export const footer = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  marginTop: 'auto',
  paddingTop: 16,
})

export const user = style({ fontSize: vars.font.size.sm, color: vars.color.textMedium, ...mixin.truncate })
