import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useCurrentUser, useSaveItem, useTree } from '../../shared/api/queries'
import { Modal } from '../../shared/components'
import { ItemForm } from '../ItemForm'

export function ItemCreate() {
  const { projectId = '' } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const { data: tree } = useTree(projectId)
  const { data: me } = useCurrentUser()
  const save = useSaveItem(projectId)
  const close = () => navigate(`/projects/${projectId}`)

  if (!tree) return null
  return (
    <Modal onClose={close}>
      <ItemForm
        item={null}
        categories={tree.categories}
        defaults={{ categoryId: search.get('category'), owner: me?.name ?? '' }}
        onSubmit={(input) => save.mutateAsync({ input }).then(close)}
        onCancel={close}
        isSaving={save.isPending}
        error={save.error?.message}
      />
    </Modal>
  )
}
