import { style } from '@vanilla-extract/css'
import { vars } from '../shared/utils/styles.css'

export const page = style({ padding: '24px 32px 48px', maxWidth: 1200 })

export const header = style({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 16,
  marginBottom: 20,
})

export const title = style({ fontSize: vars.font.size.xxl, marginBottom: 4 })

export const headerActions = style({ display: 'flex', gap: 4 })

export const toolbar = style({
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 8,
  marginBottom: 16,
})

export const spacer = style({ flex: 1 })

export const message = style({ padding: 32, color: vars.color.textMedium })
