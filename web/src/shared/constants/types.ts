export const KINDS = ['risk', 'action', 'issue', 'dependency'] as const
export type Kind = (typeof KINDS)[number]

/** Worst first. Roll-ups pick the lowest index. */
export const STATUSES = ['red', 'amber', 'green', 'closed'] as const
export type Status = (typeof STATUSES)[number]

export interface Project {
  id: string
  name: string
  created_at: string
}

export interface Category {
  id: string
  project_id: string
  parent_id: string | null
  name: string
  sort_order: number
}

export interface Item {
  id: string
  project_id: string
  category_id: string | null
  kind: Kind
  title: string
  description: string
  owner: string
  status: Status
  due_date: string | null
  due_is_week: boolean
  jira_keys: string[]
  version: number
  created_at: string
  created_by: string
  updated_at: string
  updated_by: string
}

export interface Tree {
  project: Project
  categories: Category[]
  items: Item[]
}

export interface ItemInput {
  category_id: string | null
  kind: Kind
  title: string
  description: string
  owner: string
  status: Status
  due_date: string | null
  due_is_week: boolean
  jira_keys: string[]
  version?: number
}

export interface User {
  id: string
  name: string
  email: string | null
}

export const KIND_LABEL: Record<Kind, string> = {
  risk: 'Risk',
  action: 'Action',
  issue: 'Issue',
  dependency: 'Dependency',
}

export const STATUS_LABEL: Record<Status, string> = {
  red: 'Red',
  amber: 'Amber',
  green: 'Green',
  closed: 'Closed',
}
