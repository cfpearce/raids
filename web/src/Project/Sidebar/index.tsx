import { useState, type FormEvent } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { useCreateProject, useCurrentUser, useProjects } from '../../shared/api/queries'
import { signOut } from '../../shared/auth/msal'
import { Button } from '../../shared/components'
import * as S from './Styles.css'

export function Sidebar() {
  const { data: projects } = useProjects()
  const { data: me } = useCurrentUser()
  const createProject = useCreateProject()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const p = await createProject.mutateAsync(name.trim())
    setName('')
    setAdding(false)
    navigate(`/projects/${p.id}`)
  }

  return (
    <nav className={S.sidebar}>
      <div className={S.brand}>RAID log</div>

      <div className={S.sectionTitle}>Projects</div>
      {projects?.map((p) => (
        <NavLink key={p.id} to={`/projects/${p.id}`} className={({ isActive }) => (isActive ? S.linkActive : S.link)}>
          {p.name}
        </NavLink>
      ))}

      {adding ? (
        <form onSubmit={add} className={S.addForm}>
          <input
            className={S.addInput}
            autoFocus
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setAdding(false)}
          />
          <Button type="submit" variant="primary" small isWorking={createProject.isPending}>Add</Button>
        </form>
      ) : (
        <Button variant="empty" small className={S.addButton} onClick={() => setAdding(true)}>
          + New project
        </Button>
      )}
      {createProject.error && <p className={S.error}>{createProject.error.message}</p>}

      <div className={S.footer}>
        <span className={S.user}>{me?.name}</span>
        <Button variant="empty" small onClick={() => signOut()}>Sign out</Button>
      </div>
    </nav>
  )
}
