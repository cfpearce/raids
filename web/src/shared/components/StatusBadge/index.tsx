import clsx from 'clsx'
import type { Status } from '../../constants/types'
import * as S from './Styles.css'

export function StatusBadge({ status }: { status: Status }) {
  return <span className={clsx(S.badge, S.status[status])}>{status}</span>
}
