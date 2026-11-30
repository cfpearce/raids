import type { Item, Kind } from '../../shared/constants/types'

export interface FilterState {
  search: string
  kinds: Kind[] // empty = all
  hideClosed: boolean
}

export const emptyFilters: FilterState = { search: '', kinds: [], hideClosed: false }

export const isFiltering = (f: FilterState) => f.search.trim() !== '' || f.kinds.length > 0 || f.hideClosed

export function applyFilters(items: Item[], f: FilterState): Item[] {
  const q = f.search.trim().toLowerCase()
  return items.filter(
    (it) =>
      (f.kinds.length === 0 || f.kinds.includes(it.kind)) &&
      (!f.hideClosed || it.status !== 'closed') &&
      (!q ||
        [it.title, it.description, it.owner, ...it.jira_keys].some((s) => s.toLowerCase().includes(q))),
  )
}
