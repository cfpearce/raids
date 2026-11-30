import { style, styleVariants } from '@vanilla-extract/css'
import { vars } from '../../utils/styles.css'

export const badge = style({
  display: 'inline-block',
  minWidth: 56,
  padding: '1px 8px',
  borderRadius: vars.radius.sm,
  color: vars.color.white,
  fontSize: vars.font.size.xs,
  fontWeight: 700,
  textAlign: 'center',
  textTransform: 'uppercase',
  letterSpacing: 0.4,
})

export const status = styleVariants({
  red: { background: vars.color.statusRed },
  amber: { background: vars.color.statusAmber },
  green: { background: vars.color.statusGreen },
  closed: { background: vars.color.statusClosed },
})
