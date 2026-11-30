import { style } from '@vanilla-extract/css'
import { vars } from '../../shared/utils/styles.css'

export const form = style({ display: 'flex', flexDirection: 'column', gap: 16 })

export const heading = style({ fontSize: vars.font.size.xl, paddingRight: 32 })

export const meta = style({ margin: 0, fontSize: vars.font.size.sm, color: vars.color.textLight })

export const error = style({ margin: 0, fontSize: vars.font.size.sm, color: vars.color.danger })

export const actions = style({ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 4 })

export const spacer = style({ flex: 1 })
