import { style } from '@vanilla-extract/css'
import { mixin, vars } from '../shared/utils/styles.css'

export const layout = style({ display: 'flex', height: '100%' })

export const main = style({ flex: 1, minWidth: 0, ...mixin.scrollable })

export const message = style({ padding: 32, color: vars.color.textMedium })

export const signIn = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 12,
  height: '100%',
  color: vars.color.textDark,
})
