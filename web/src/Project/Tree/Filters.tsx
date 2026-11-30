import clsx from 'clsx'
import { KINDS, KIND_LABEL, type Kind } from '../../shared/constants/types'
import { emptyFilters, isFiltering, type FilterState } from './filters'
import * as S from './Styles.css'

interface Props {
  value: FilterState
  onChange: (f: FilterState) => void
}

export function Filters({ value, onChange }: Props) {
  const toggleKind = (k: Kind) =>
    onChange({ ...value, kinds: value.kinds.includes(k) ? value.kinds.filter((x) => x !== k) : [...value.kinds, k] })

  return (
    <div className={S.filters}>
      <input
        className={S.search}
        type="search"
        placeholder="Search title, owner, Jira…"
        value={value.search}
        onChange={(e) => onChange({ ...value, search: e.target.value })}
      />
      {KINDS.map((k) => (
        <button
          key={k}
          type="button"
          className={clsx(S.chip, value.kinds.includes(k) && S.chipActive)}
          onClick={() => toggleKind(k)}
        >
          {KIND_LABEL[k]}
        </button>
      ))}
      <button
        type="button"
        className={clsx(S.chip, value.hideClosed && S.chipActive)}
        onClick={() => onChange({ ...value, hideClosed: !value.hideClosed })}
      >
        Hide closed
      </button>
      {isFiltering(value) && (
        <button type="button" className={S.clear} onClick={() => onChange(emptyFilters)}>
          Clear
        </button>
      )}
    </div>
  )
}
