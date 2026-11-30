import { Outlet } from 'react-router'
import { Sidebar } from '../Project/Sidebar'
import * as S from './Styles.css'

export function Layout() {
  return (
    <div className={S.layout}>
      <Sidebar />
      <main className={S.main}>
        <Outlet />
      </main>
    </div>
  )
}
