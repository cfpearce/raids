import { z } from 'zod'
import { KINDS, STATUSES, type Item, type ItemInput } from '../../shared/constants/types'

const JIRA_KEY = /^[A-Z][A-Z0-9_]*-\d+$/

/** Splits "abc-1, ABC-2 ABC-3" into upper-cased keys. */
export const parseJiraKeys = (text: string) =>
  [...new Set(text.split(/[\s,;]+/).map((k) => k.trim().toUpperCase()).filter(Boolean))]

// The form works in strings (what inputs give you) and converts to the API shape on submit.
export const itemSchema = z.object({
  kind: z.enum(KINDS),
  status: z.enum(STATUSES),
  title: z.string().trim().min(1, 'Title is required').max(300),
  description: z.string().max(20_000),
  owner: z.string().trim().max(200),
  categoryId: z.string(),
  dueDate: z.string(),
  dueIsWeek: z.boolean(),
  jira: z.string().refine(
    (text) => parseJiraKeys(text).every((k) => JIRA_KEY.test(k)),
    'Use Jira keys like ABC-123, separated by commas',
  ),
})

export type ItemFormValues = z.infer<typeof itemSchema>

export function toFormValues(item: Item | null, defaults: { categoryId: string | null; owner: string }): ItemFormValues {
  return item
    ? {
        kind: item.kind,
        status: item.status,
        title: item.title,
        description: item.description,
        owner: item.owner,
        categoryId: item.category_id ?? '',
        dueDate: item.due_date ?? '',
        dueIsWeek: item.due_is_week,
        jira: item.jira_keys.join(', '),
      }
    : {
        kind: 'action',
        status: 'green',
        title: '',
        description: '',
        owner: defaults.owner,
        categoryId: defaults.categoryId ?? '',
        dueDate: '',
        dueIsWeek: false,
        jira: '',
      }
}

export function toInput(v: ItemFormValues, version?: number): ItemInput {
  return {
    kind: v.kind,
    status: v.status,
    title: v.title,
    description: v.description,
    owner: v.owner,
    category_id: v.categoryId || null,
    due_date: v.dueDate || null,
    due_is_week: !!v.dueDate && v.dueIsWeek,
    jira_keys: parseJiraKeys(v.jira),
    version,
  }
}
