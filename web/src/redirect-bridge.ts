// MSAL v5 sends every sign-in and token response through this page.
import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge'

broadcastResponseToMainFrame()
