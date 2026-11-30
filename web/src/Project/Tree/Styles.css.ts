import { style } from '@vanilla-extract/css'
import { mixin, vars } from '../../shared/utils/styles.css'

export const tree = style({
  border: `1px solid ${vars.color.borderLight}`,
  borderRadius: vars.radius.md,
  overflow: 'hidden',
})

export const empty = style({ padding: '32px 0', color: vars.color.textMedium })

export const category = style({
  selectors: { '& + &': { borderTop: `1px solid ${vars.color.borderLight}` } },
})

export const categoryHeader = style({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  minHeight: 42,
  paddingRight: 8,
  background: vars.color.backgroundLightest,
  borderBottom: `1px solid ${vars.color.borderLight}`,
})

// Category actions only show on hover/focus to keep the tree calm.
export const categoryActions = style({
  display: 'flex',
  alignItems: 'center',
  gap: 2,
  marginLeft: 'auto',
  opacity: 0,
  transition: 'opacity 0.1s',
  selectors: {
    [`${categoryHeader}:hover &, ${categoryHeader}:focus-within &`]: { opacity: 1 },
  },
})

export const chevron = style({
  width: 20,
  border: 'none',
  background: 'transparent',
  color: vars.color.textMedium,
  ...mixin.clickable,
})

export const categoryName = style({ fontWeight: 600, ...mixin.clickable, ...mixin.truncate })

export const actionLink = style({
  padding: '4px 8px',
  borderRadius: vars.radius.sm,
  fontSize: vars.font.size.sm,
  color: vars.color.textDark,
  selectors: { '&:hover': { background: vars.color.backgroundLight, textDecoration: 'none' } },
})

export const stats = style({
  display: 'inline-flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 10,
  fontSize: vars.font.size.sm,
  color: vars.color.textMedium,
})

export const overdue = style({ color: vars.color.danger, fontWeight: 600 })

export const item = style({
  display: 'grid',
  gridTemplateColumns: '18px minmax(0, 1fr) 140px 120px 160px 72px',
  alignItems: 'center',
  gap: 12,
  minHeight: 40,
  paddingRight: 12,
  borderBottom: `1px solid ${vars.color.backgroundLight}`,
  ...mixin.clickable,
  selectors: { '&:hover': { background: vars.color.backgroundLightest } },
})

export const itemTitle = style({ color: vars.color.textDarkest, ...mixin.truncate })

export const itemOwner = style({ fontSize: vars.font.size.sm, color: vars.color.textMedium, ...mixin.truncate })

export const due = style({ fontSize: vars.font.size.sm, color: vars.color.textMedium })

export const dueOverdue = style([due, { color: vars.color.danger, fontWeight: 600 }])

export const jira = style({
  display: 'flex',
  gap: 6,
  fontSize: vars.font.size.sm,
  ...mixin.truncate,
})

export const uncategorised = style({ borderTop: `1px solid ${vars.color.borderLight}` })

export const uncategorisedTitle = style({
  padding: '10px 12px',
  fontSize: vars.font.size.sm,
  fontWeight: 600,
  color: vars.color.textMedium,
  background: vars.color.backgroundLightest,
})

export const filters = style({ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 })

export const search = style({
  width: 220,
  height: 32,
  padding: '0 10px',
  border: `1px solid ${vars.color.borderInput}`,
  borderRadius: vars.radius.sm,
  background: vars.color.backgroundLightest,
  selectors: { '&:focus': { background: vars.color.white, borderColor: vars.color.primary, outline: 'none' } },
})

export const chip = style({
  height: 32,
  padding: '0 10px',
  border: 'none',
  borderRadius: vars.radius.sm,
  background: 'transparent',
  color: vars.color.textDark,
  ...mixin.clickable,
  selectors: { '&:hover': { background: vars.color.backgroundLight } },
})

export const chipActive = style({
  background: vars.color.primary,
  color: vars.color.white,
  selectors: { '&:hover': { background: vars.color.primaryHover } },
})

export const clear = style([chip, { color: vars.color.textMedium }])
