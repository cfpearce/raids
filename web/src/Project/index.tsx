import { useMemo, useState } from 'react'
import { Outlet, useNavigate, useParams } from 'react-router'
import { useDeleteProject, useRenameProject, useTree } from '../shared/api/queries'
import { Button, Spinner } from '../shared/components'
import type { Category } from '../shared/constants/types'
import { buildTree } from '../shared/utils/tree'
import { CategoryDialog } from './CategoryDialog'
import { Filters } from './Tree/Filters'
import { applyFilters, emptyFilters, isFiltering, type FilterState } from './Tree/filters'
import { StatsLine } from './Tree/StatsLine'
import { Tree } from './Tree'
import * as S from './Styles.css'

export type CategoryDialogState = { mode: 'create'; parentId: string | null } | { mode: 'edit'; category: Category } | null

export function Project() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const { data, isPending, error } = useTree(projectId)
  const rename = useRenameProject()
  const del = useDeleteProject()
  const [filters, setFilters] = useState<FilterState>(emptyFilters)
  const [dialog, setDialog] = useState<CategoryDialogState>(null)

  const root = useMemo(
    () => (data ? buildTree(data.categories, applyFilters(data.items, filters)) : null),
    [data, filters],
  )

  if (isPending) return <Spinner />
  if (error || !data || !root) return <p className={S.message}>Couldn't load this project: {error?.message}</p>

  async function renameProject() {
    const name = prompt('Project name', data!.project.name)?.trim()
    if (name && name !== data!.project.name) await rename.mutateAsync({ id: projectId, name })
  }

  async function deleteProject() {
    if (!confirm(`Delete project "${data!.project.name}"? It must be empty.`)) return
    try {
      await del.mutateAsync(projectId)
      navigate('/')
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <div className={S.page}>
      <header className={S.header}>
        <div>
          <h1 className={S.title}>{data.project.name}</h1>
          <StatsLine stats={root.stats} />
        </div>
        <div className={S.headerActions}>
          <Button variant="empty" small onClick={renameProject}>Rename</Button>
          <Button variant="empty" small onClick={deleteProject}>Delete</Button>
        </div>
      </header>

      <div className={S.toolbar}>
        <Filters value={filters} onChange={setFilters} />
        <span className={S.spacer} />
        <Button onClick={() => setDialog({ mode: 'create', parentId: null })}>+ Category</Button>
        <Button variant="primary" onClick={() => navigate('items/new')}>+ Item</Button>
      </div>

      <Tree
        root={root}
        hideEmpty={isFiltering(filters)}
        onAddCategory={(parentId) => setDialog({ mode: 'create', parentId })}
        onEditCategory={(category) => setDialog({ mode: 'edit', category })}
      />

      {dialog && (
        <CategoryDialog projectId={projectId} categories={data.categories} state={dialog} onClose={() => setDialog(null)} />
      )}

      {/* Item create / details modals */}
      <Outlet />
    </div>
  )
}
