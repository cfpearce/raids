import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, KindIcon, StatusBadge } from '../../shared/components'
import type { Category, Item } from '../../shared/constants/types'
import { formatDue, isOverdue, type Node } from '../../shared/utils/tree'
import { StatsLine } from './StatsLine'
import * as S from './Styles.css'

const jiraBase = (import.meta.env.VITE_JIRA_BASE_URL as string | undefined)?.replace(/\/$/, '')

interface Handlers {
  hideEmpty: boolean
  onAddCategory: (parentId: string | null) => void
  onEditCategory: (c: Category) => void
}

export function Tree({ root, ...handlers }: { root: Node } & Handlers) {
  const children = root.children.filter((c) => !handlers.hideEmpty || c.stats.total > 0)
  if (children.length === 0 && root.items.length === 0) {
    return <p className={S.empty}>{handlers.hideEmpty ? 'Nothing matches the filters.' : 'Add a category or an item to get started.'}</p>
  }
  return (
    <div className={S.tree}>
      {children.map((n) => (
        <CategoryNode key={n.category!.id} node={n} depth={0} {...handlers} />
      ))}
      {root.items.length > 0 && (
        <div className={S.uncategorised}>
          <div className={S.uncategorisedTitle}>Not in a category</div>
          <ItemList items={root.items} depth={0} />
        </div>
      )}
    </div>
  )
}

function CategoryNode({ node, depth, ...handlers }: { node: Node; depth: number } & Handlers) {
  const [open, setOpen] = useState(true)
  const category = node.category!
  const children = node.children.filter((c) => !handlers.hideEmpty || c.stats.total > 0)

  return (
    <section className={S.category}>
      <div className={S.categoryHeader} style={{ paddingLeft: 8 + depth * 22 }}>
        <button className={S.chevron} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle">
          {open ? '▾' : '▸'}
        </button>
        <span className={S.categoryName} onClick={() => setOpen(!open)}>{category.name}</span>
        <StatsLine stats={node.stats} />
        <span className={S.categoryActions}>
          <Link to={`items/new?category=${category.id}`} className={S.actionLink}>+ Item</Link>
          <Button variant="empty" small onClick={() => handlers.onAddCategory(category.id)}>+ Sub-category</Button>
          <Button variant="empty" small onClick={() => handlers.onEditCategory(category)}>Edit</Button>
        </span>
      </div>
      {open && (
        <>
          {children.map((n) => (
            <CategoryNode key={n.category!.id} node={n} depth={depth + 1} {...handlers} />
          ))}
          <ItemList items={node.items} depth={depth + 1} />
        </>
      )}
    </section>
  )
}

function ItemList({ items, depth }: { items: Item[]; depth: number }) {
  const navigate = useNavigate()
  // The whole row opens the item, but it's a div rather than a link so the Jira links inside
  // it are valid HTML. The title is the real link for keyboard and middle-click users.
  return (
    <>
      {items.map((it) => (
        <div key={it.id} className={S.item} style={{ paddingLeft: 14 + depth * 22 }} onClick={() => navigate(`items/${it.id}`)}>
          <KindIcon kind={it.kind} />
          <Link to={`items/${it.id}`} className={S.itemTitle} onClick={(e) => e.stopPropagation()}>{it.title}</Link>
          <span className={S.itemOwner}>{it.owner}</span>
          <span className={isOverdue(it) ? S.dueOverdue : S.due}>{formatDue(it)}</span>
          <span className={S.jira}>
            {it.jira_keys.map((k) =>
              jiraBase ? (
                <a key={k} href={`${jiraBase}/browse/${k}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                  {k}
                </a>
              ) : (
                <span key={k}>{k}</span>
              ),
            )}
          </span>
          <StatusBadge status={it.status} />
        </div>
      ))}
    </>
  )
}
