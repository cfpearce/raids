import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { msal } from '../shared/auth/msal'
import { ApiError } from '../shared/api/client'
import { SignIn } from './SignIn'
import { router } from './Routes'
import './BaseStyles.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Don't hammer the API with retries for errors a retry can't fix.
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
})

export function App() {
  if (!msal.getActiveAccount()) return <SignIn />
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
