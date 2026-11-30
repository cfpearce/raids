import clsx from 'clsx'
import { KIND_LABEL, type Kind } from '../../constants/types'
import * as S from './Styles.css'

export function KindIcon({ kind }: { kind: Kind }) {
  return (
    <span className={clsx(S.icon, S.kind[kind])} title={KIND_LABEL[kind]}>
      {KIND_LABEL[kind][0]}
    </span>
  )
}
