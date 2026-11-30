import { globalStyle } from '@vanilla-extract/css'
import { vars } from '../shared/utils/styles.css'

globalStyle('*, *::before, *::after', { boxSizing: 'border-box' })

globalStyle('html, body, #root', { height: '100%', margin: 0 })

globalStyle('body', {
  fontFamily: vars.font.body,
  fontSize: vars.font.size.md,
  color: vars.color.textDarkest,
  background: vars.color.white,
  WebkitFontSmoothing: 'antialiased',
})

globalStyle('button, input, select, textarea', { font: 'inherit', color: 'inherit' })

globalStyle('a', { color: vars.color.primary, textDecoration: 'none' })
globalStyle('a:hover', { textDecoration: 'underline' })

globalStyle('h1, h2, h3', { margin: 0, fontWeight: 500 })
