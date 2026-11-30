// Design tokens and mixins, in the spirit of jira_clone's shared/utils/styles.js but typed and
// compiled to plain CSS variables by vanilla-extract.
import { createGlobalTheme, type StyleRule } from '@vanilla-extract/css'

export const vars = createGlobalTheme(':root', {
  color: {
    primary: '#0052cc',
    primaryHover: '#0747a6',
    danger: '#de350b',
    textDarkest: '#172b4d',
    textDark: '#42526e',
    textMedium: '#5e6c84',
    textLight: '#8993a4',
    backgroundLightest: '#f4f5f7',
    backgroundLight: '#ebecf0',
    backgroundMedium: '#dfe1e6',
    borderLight: '#dfe1e6',
    borderInput: '#dfe1e6',
    white: '#ffffff',
    overlay: 'rgba(9, 30, 66, 0.54)',

    statusRed: '#de350b',
    statusAmber: '#ff991f',
    statusGreen: '#36b37e',
    statusClosed: '#8993a4',

    kindRisk: '#e5493a',
    kindAction: '#4fade6',
    kindIssue: '#904ee2',
    kindDependency: '#f89c1c',
  },
  font: {
    body: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    size: { xs: '11.5px', sm: '13px', md: '14.5px', lg: '16px', xl: '20px', xxl: '24px' },
  },
  radius: { sm: '3px', md: '4px', lg: '8px' },
  shadow: {
    modal: '0 8px 16px -4px rgba(9, 30, 66, 0.25), 0 0 0 1px rgba(9, 30, 66, 0.08)',
  },
})

export const mixin = {
  truncate: {
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
  } satisfies StyleRule,
  clickable: { cursor: 'pointer', userSelect: 'none' } satisfies StyleRule,
  scrollable: { overflowX: 'hidden', overflowY: 'auto' } satisfies StyleRule,
  focusRing: {
    outline: `2px solid ${vars.color.primary}`,
    outlineOffset: '1px',
  } satisfies StyleRule,
}
