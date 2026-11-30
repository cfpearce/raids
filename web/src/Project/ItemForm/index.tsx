import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Button, Checkbox, FieldRow, Input, Select, Textarea } from '../../shared/components'
import {
  KINDS,
  KIND_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Category,
  type Item,
  type ItemInput,
} from '../../shared/constants/types'
import { categoryPaths } from '../../shared/utils/tree'
import { itemSchema, toFormValues, toInput, type ItemFormValues } from './schema'
import * as S from './Styles.css'

interface Props {
  item: Item | null
  categories: Category[]
  defaults: { categoryId: string | null; owner: string }
  onSubmit: (input: ItemInput) => Promise<unknown>
  onDelete?: () => Promise<unknown>
  onCancel: () => void
  isSaving: boolean
  isDeleting?: boolean
  error?: string
}

export function ItemForm({ item, categories, defaults, onSubmit, onDelete, onCancel, isSaving, isDeleting, error }: Props) {
  const { register, handleSubmit, watch, formState } = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: toFormValues(item, defaults),
  })
  const errors = formState.errors
  const hasDue = !!watch('dueDate')

  const submit = handleSubmit((v) => onSubmit(toInput(v, item?.version)).catch(() => undefined))

  return (
    <form className={S.form} onSubmit={submit}>
      <h2 className={S.heading}>{item ? 'Edit item' : 'New item'}</h2>

      <FieldRow>
        <Select label="Type" options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))} {...register('kind')} />
        <Select label="Status" options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} {...register('status')} />
      </FieldRow>

      <Input label="Title" autoFocus={!item} {...register('title')} error={errors.title?.message} />

      <Textarea label="Description" rows={6} {...register('description')} error={errors.description?.message} />

      <FieldRow>
        <Input label="Owner" {...register('owner')} error={errors.owner?.message} />
        <Select
          label="Category"
          options={[{ value: '', label: '(none)' }, ...categoryPaths(categories).map((c) => ({ value: c.id, label: c.label }))]}
          {...register('categoryId')}
        />
      </FieldRow>

      <FieldRow>
        <Input label="Due" type="date" {...register('dueDate')} />
        <Checkbox label="Week only (saved as w/c Monday)" disabled={!hasDue} {...register('dueIsWeek')} />
      </FieldRow>

      <Input label="Jira tickets" placeholder="ABC-123, ABC-456" {...register('jira')} error={errors.jira?.message} />

      {item && (
        <p className={S.meta}>
          Created by {item.created_by || 'unknown'} · updated by {item.updated_by || 'unknown'},{' '}
          {new Date(item.updated_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      )}
      {error && <p className={S.error}>{error}</p>}

      <div className={S.actions}>
        {onDelete && (
          <Button variant="danger" isWorking={isDeleting} onClick={() => confirm(`Delete "${item?.title}"? This can't be undone.`) && onDelete().catch(() => undefined)}>
            Delete
          </Button>
        )}
        <span className={S.spacer} />
        <Button variant="empty" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary" isWorking={isSaving}>Save</Button>
      </div>
    </form>
  )
}
