import { useNavigate, useParams } from 'react-router'
import { ApiError } from '../../shared/api/client'
import { useDeleteItem, useSaveItem, useTree } from '../../shared/api/queries'
import { Modal } from '../../shared/components'
import { ItemForm } from '../ItemForm'

export function ItemDetails() {
  const { projectId = '', itemId = '' } = useParams()
  const navigate = useNavigate()
  const { data: tree, refetch } = useTree(projectId)
  const save = useSaveItem(projectId)
  const del = useDeleteItem(projectId)
  const close = () => navigate(`/projects/${projectId}`)

  const item = tree?.items.find((i) => i.id === itemId)
  if (!tree) return null
  if (!item) {
    return (
      <Modal onClose={close} width={420}>
        <p>This item doesn't exist any more.</p>
      </Modal>
    )
  }

  const conflict = save.error instanceof ApiError && save.error.status === 409

  return (
    <Modal onClose={close}>
      {/* Keyed on version so the form resets with fresh values after a reload. */}
      <ItemForm
        key={item.version}
        item={item}
        categories={tree.categories}
        defaults={{ categoryId: item.category_id, owner: item.owner }}
        onSubmit={(input) => save.mutateAsync({ id: item.id, input }).then(close)}
        onDelete={() => del.mutateAsync(item.id).then(close)}
        onCancel={close}
        isSaving={save.isPending}
        isDeleting={del.isPending}
        error={
          conflict
            ? 'Someone else saved this item while you were editing. Reload to see their changes (yours will be lost).'
            : (save.error?.message ?? del.error?.message)
        }
      />
      {conflict && (
        <p>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault()
              save.reset()
              refetch()
            }}
          >
            Reload item
          </a>
        </p>
      )}
    </Modal>
  )
}
