import { StatusBadge } from '../../shared/components'
import { formatDate, type Stats } from '../../shared/utils/tree'
import * as S from './Styles.css'

/** The roll-up shown on each category: count, latest due date, worst status. */
export function StatsLine({ stats }: { stats: Stats }) {
  if (stats.total === 0) return <span className={S.stats}>No items</span>
  return (
    <span className={S.stats}>
      {stats.worst && <StatusBadge status={stats.worst} />}
      <span>
        {stats.total} {stats.total === 1 ? 'item' : 'items'} · {stats.open} open
      </span>
      {stats.overdue > 0 && <span className={S.overdue}>{stats.overdue} overdue</span>}
      {stats.latestDue && <span>latest due {formatDate(stats.latestDue)}</span>}
    </span>
  )
}
