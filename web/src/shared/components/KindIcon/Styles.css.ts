import { style, styleVariants } from '@vanilla-extract/css'
import { vars } from '../../utils/styles.css'

export const icon = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: 18,
  height: 18,
  borderRadius: vars.radius.sm,
  color: vars.color.white,
  fontSize: 11,
  fontWeight: 700,
})

export const kind = styleVariants({
  risk: { background: vars.color.kindRisk },
  action: { background: vars.color.kindAction },
  issue: { background: vars.color.kindIssue },
  dependency: { background: vars.color.kindDependency },
})
