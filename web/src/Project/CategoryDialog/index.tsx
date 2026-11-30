import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useDeleteCategory, useSaveCategory } from '../../shared/api/queries'
import { Button, Input, Modal, Select } from '../../shared/components'
import type { Category } from '../../shared/constants/types'
import { categoryPaths, descendants } from '../../shared/utils/tree'
import type { CategoryDialogState } from '..'
import * as S from '../ItemForm/Styles.css'

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  parentId: z.string(),
})
type Values = z.infer<typeof schema>

interface Props {
  projectId: string
  categories: Category[]
  state: NonNullable<CategoryDialogState>
  onClose: () => void
}

export function CategoryDialog({ projectId, categories, state, onClose }: Props) {
  const editing = state.mode === 'edit' ? state.category : undefined
  const save = useSaveCategory(projectId)
  const del = useDeleteCategory(projectId)
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: editing?.name ?? '',
      parentId: (editing ? editing.parent_id : state.mode === 'create' ? state.parentId : null) ?? '',
    },
  })

  // A category can't be moved under itself or anything below it.
  const blocked = editing ? descendants(categories, editing.id) : new Set<string>()
  const parentOptions = [
    { value: '', label: '(top level)' },
    ...categoryPaths(categories)
      .filter((c) => !blocked.has(c.id))
      .map((c) => ({ value: c.id, label: c.label })),
  ]

  const onSubmit = handleSubmit(async (v) => {
    await save.mutateAsync({ category: editing, name: v.name, parentId: v.parentId || null })
    onClose()
  })

  async function remove() {
    if (!editing || !confirm(`Delete category "${editing.name}"?`)) return
    await del.mutateAsync(editing.id).then(onClose, () => undefined)
  }

  const error = save.error?.message ?? del.error?.message

  return (
    <Modal onClose={onClose} width={480}>
      <form className={S.form} onSubmit={onSubmit}>
        <h2 className={S.heading}>{editing ? 'Edit category' : 'New category'}</h2>
        <Input label="Name" autoFocus {...register('name')} error={formState.errors.name?.message} />
        <Select label="Inside" options={parentOptions} {...register('parentId')} />
        {error && <p className={S.error}>{error}</p>}
        <div className={S.actions}>
          {editing && (
            <Button variant="danger" onClick={remove} isWorking={del.isPending}>Delete</Button>
          )}
          <span className={S.spacer} />
          <Button variant="empty" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" isWorking={save.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}
