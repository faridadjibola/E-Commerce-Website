import { ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react'
import type { PaginationMeta } from '../../lib/adminApi'

const STATUS_STYLES: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-700',
  paid: 'bg-emerald-50 text-emerald-700',
  delivered: 'bg-emerald-50 text-emerald-700',
  processing: 'bg-blue-50 text-blue-700',
  shipped: 'bg-indigo-50 text-indigo-700',
  pending: 'bg-amber-50 text-amber-700',
  draft: 'bg-amber-50 text-amber-700',
  archived: 'bg-gray-100 text-gray-600',
  cancelled: 'bg-red-50 text-red-700',
  refunded: 'bg-purple-50 text-purple-700',
}

export function AdminStatusBadge({ status }: { status?: string }) {
  const key = (status || 'unknown').toLowerCase()
  const style = STATUS_STYLES[key] || 'bg-gray-100 text-gray-700'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${style}`}>
      {key}
    </span>
  )
}

export function AdminLoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
      <LoaderCircle className="h-6 w-6 animate-spin text-gray-700" aria-hidden="true" />
      <p className="mt-3 text-sm text-gray-600">{label}</p>
    </div>
  )
}

export function AdminErrorBanner({ message }: { message?: string }) {
  if (!message) return null
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </div>
  )
}

export function AdminPagination({
  pagination,
  onPageChange,
}: {
  pagination: PaginationMeta
  onPageChange: (nextPage: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil((pagination.total || 0) / (pagination.limit || 20)))
  if (totalPages <= 1) return null

  return (
    <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 text-sm text-gray-600">
      <div>
        Page <span className="font-medium text-gray-900">{pagination.page}</span> of{' '}
        <span className="font-medium text-gray-900">{totalPages}</span> ({pagination.total} total)
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </button>
        <button
          type="button"
          disabled={pagination.page >= totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
