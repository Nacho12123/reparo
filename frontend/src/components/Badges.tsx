import { CATEGORY_LABEL, PRIORITY_LABEL, STATUS_LABEL } from '../labels'
import type { Category, Priority, Status } from '../types'

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`prio prio-${priority}`}>{PRIORITY_LABEL[priority]}</span>
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`status status-${status}`}>{STATUS_LABEL[status]}</span>
}

export function CategoryTag({ category }: { category: Category }) {
  return <span className="tag">{CATEGORY_LABEL[category]}</span>
}

