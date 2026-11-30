import {
  InteractionRequiredAuthError,
  PublicClientApplication,
  type Configuration,
} from '@azure/msal-browser'

// One Entra app registration serves as both the SPA and the API it calls.
const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID as string
const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID as string

export const apiScope = `api://${clientId}/access`

const config: Configuration = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri: `${window.location.origin}/redirect.html`,
    postLogoutRedirectUri: window.location.origin,
  },
  cache: { cacheLocation: 'localStorage' },
}

export const msal = new PublicClientApplication(config)

export async function initAuth() {
  await msal.initialize()
  const result = await msal.handleRedirectPromise()
  if (result?.account) msal.setActiveAccount(result.account)
  if (!msal.getActiveAccount()) {
    const [first] = msal.getAllAccounts()
    if (first) msal.setActiveAccount(first)
  }
}

export function signIn() {
  return msal.loginRedirect({ scopes: [apiScope] })
}

export function signOut() {
  return msal.logoutRedirect()
}

export async function getToken(): Promise<string> {
  const account = msal.getActiveAccount()
  if (!account) {
    await signIn()
    throw new Error('redirecting to sign in')
  }
  try {
    const r = await msal.acquireTokenSilent({ scopes: [apiScope], account })
    return r.accessToken
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      await msal.acquireTokenRedirect({ scopes: [apiScope], account })
    }
    throw e
  }
}
