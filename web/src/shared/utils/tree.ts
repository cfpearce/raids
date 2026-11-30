import { STATUSES, type Category, type Item, type Status } from '../constants/types'

export interface Stats {
  total: number
  open: number
  overdue: number
  /** Latest due date among open items (end of week for week-only dates). */
  latestDue: string | null
  /** Worst status among open items, or 'closed' when everything is closed. */
  worst: Status | null
}

export interface Node {
  category: Category | null // null = project root
  children: Node[]
  items: Item[]
  stats: Stats
}

export function todayIso(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** A week-only item counts as due on the Sunday of that week. */
export function effectiveDue(item: Item): string | null {
  if (!item.due_date) return null
  return item.due_is_week ? addDays(item.due_date, 6) : item.due_date
}

export function isOverdue(item: Item, today = todayIso()): boolean {
  const due = effectiveDue(item)
  return item.status !== 'closed' && due !== null && due < today
}

function worse(a: Status | null, b: Status | null): Status | null {
  if (a === null) return b
  if (b === null) return a
  return STATUSES.indexOf(a) <= STATUSES.indexOf(b) ? a : b
}

function emptyStats(): Stats {
  return { total: 0, open: 0, overdue: 0, latestDue: null, worst: null }
}

function merge(into: Stats, from: Stats) {
  into.total += from.total
  into.open += from.open
  into.overdue += from.overdue
  into.worst = worse(into.worst, from.worst)
  if (from.latestDue && (!into.latestDue || from.latestDue > into.latestDue)) into.latestDue = from.latestDue
}

function statsFor(items: Item[], today: string): Stats {
  const s = emptyStats()
  for (const it of items) {
    s.total++
    s.worst = worse(s.worst, it.status)
    if (it.status === 'closed') continue
    s.open++
    if (isOverdue(it, today)) s.overdue++
    const due = effectiveDue(it)
    if (due && (!s.latestDue || due > s.latestDue)) s.latestDue = due
  }
  return s
}

/** Builds the category tree and rolls stats up from every level below each category. */
export function buildTree(categories: Category[], items: Item[]): Node {
  const today = todayIso()
  const byParent = new Map<string | null, Category[]>()
  const known = new Set(categories.map((c) => c.id))
  for (const c of categories) {
    // A parent that no longer exists would orphan a branch; show it at the top instead.
    const key = c.parent_id && known.has(c.parent_id) ? c.parent_id : null
    byParent.set(key, [...(byParent.get(key) ?? []), c])
  }
  const itemsBy = new Map<string | null, Item[]>()
  for (const it of items) {
    const key = it.category_id && known.has(it.category_id) ? it.category_id : null
    itemsBy.set(key, [...(itemsBy.get(key) ?? []), it])
  }

  const build = (category: Category | null): Node => {
    const key = category?.id ?? null
    const own = itemsBy.get(key) ?? []
    const children = (byParent.get(key) ?? [])
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
      .map(build)
    const stats = statsFor(own, today)
    for (const ch of children) merge(stats, ch.stats)
    return { category, children, items: own, stats }
  }
  return build(null)
}

/** Every category id at or below `id`, used to stop a category being moved into its own subtree. */
export function descendants(categories: Category[], id: string): Set<string> {
  const out = new Set<string>([id])
  let grew = true
  while (grew) {
    grew = false
    for (const c of categories) {
      if (c.parent_id && out.has(c.parent_id) && !out.has(c.id)) {
        out.add(c.id)
        grew = true
      }
    }
  }
  return out
}

/** "Indented" path labels for category pickers, e.g. "Delivery / Testing". */
export function categoryPaths(categories: Category[]): { id: string; label: string }[] {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const path = (c: Category): string => {
    const parts = [c.name]
    let p = c.parent_id ? byId.get(c.parent_id) : undefined
    let guard = 0
    while (p && guard++ < 50) {
      parts.unshift(p.name)
      p = p.parent_id ? byId.get(p.parent_id) : undefined
    }
    return parts.join(' / ')
  }
  return categories.map((c) => ({ id: c.id, label: path(c) })).sort((a, b) => a.label.localeCompare(b.label))
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function formatDue(item: Pick<Item, 'due_date' | 'due_is_week'>): string {
  if (!item.due_date) return ''
  const d = dateFmt.format(new Date(`${item.due_date}T00:00:00`))
  return item.due_is_week ? `w/c ${d}` : d
}

export function formatDate(iso: string | null): string {
  return iso ? dateFmt.format(new Date(`${iso}T00:00:00`)) : ''
}
