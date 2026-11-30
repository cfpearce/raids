import { signIn } from '../shared/auth/msal'
import { Button } from '../shared/components'
import * as S from './Styles.css'

export function SignIn() {
  return (
    <div className={S.signIn}>
      <h1>RAID log</h1>
      <p>Risks, actions, issues and dependencies.</p>
      <Button variant="primary" onClick={() => signIn()}>Sign in with Microsoft</Button>
    </div>
  )
}
