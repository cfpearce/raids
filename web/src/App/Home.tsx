import { Navigate } from 'react-router'
import { useProjects } from '../shared/api/queries'
import { Spinner } from '../shared/components'
import * as S from './Styles.css'

export function Home() {
  const { data: projects, isPending, error } = useProjects()
  if (isPending) return <Spinner />
  if (error) return <p className={S.message}>Couldn't load projects: {error.message}</p>
  if (projects.length > 0) return <Navigate to={`/projects/${projects[0].id}`} replace />
  return <p className={S.message}>No projects yet. Create one from the sidebar.</p>
}
