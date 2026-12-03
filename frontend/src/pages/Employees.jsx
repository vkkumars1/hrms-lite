import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import PageHeader from '../components/PageHeader'
import EmployeeForm from '../components/EmployeeForm'
import { EASE, Magnetic, Spotlight } from '../components/fx'
import { Avatar, Button, Confirm, Empty, ErrorState, Sheet, Skeleton } from '../components/ui'
import { useToast } from '../components/Toast'
import { api, useApi } from '../lib/api'
import { cx } from '../lib/utils'

const SORTS = {
  newest: { label: 'Newest', fn: (a, b) => b.id - a.id },
  name: { label: 'Name A to Z', fn: (a, b) => a.full_name.localeCompare(b.full_name) },
  id: { label: 'Employee ID', fn: (a, b) => a.employee_id.localeCompare(b.employee_id, undefined, { numeric: true }) },
}

// People page: search, filter by department, sort, and add / edit / delete.
export default function Employees() {
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const { data: people, error, loading, reload } = useApi(api.employees.list)

  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('All')
  const [sort, setSort] = useState('newest')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  // "?new=1" in the URL opens the add sheet (used by the quick search)
  const adding = params.get('new') === '1'
  const closeSheet = () => {
    setEditing(null)
    if (adding) setParams({}, { replace: true })
  }

  // Unique departments for the filter chips
  const departments = useMemo(() => ['All', ...new Set((people ?? []).map((p) => p.department))].sort((a, b) => (a === 'All' ? -1 : b === 'All' ? 1 : a.localeCompare(b))), [people])

  // Search + department filter + sort, recalculated only when inputs change
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (people ?? [])
      .filter((p) => dept === 'All' || p.department === dept)
      .filter((p) => !q || [p.full_name, p.employee_id, p.email, p.department].some((v) => v.toLowerCase().includes(q)))
      .sort(SORTS[sort].fn)
  }, [people, query, dept, sort])

  const save = async (body) => {
    if (editing) {
      await api.employees.update(editing.id, body)
      toast(`${body.full_name} updated`)
    } else {
      await api.employees.create(body)
      toast(`${body.full_name} joined the team`)
    }
    closeSheet()
    reload({ quiet: true })
  }

  const remove = async () => {
    setBusy(true)
    try {
      await api.employees.remove(deleting.id)
      toast(`${deleting.full_name} removed`)
      setDeleting(null)
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        index="02"
        eyebrow="People"
        title="The whole team"
        italic={['team']}
        aside={
          <Magnetic>
            <Button onClick={() => setParams({ new: '1' })}>
              <span className="text-lg leading-none">+</span> Add employee
            </Button>
          </Magnetic>
        }
      >
        {people ? `${people.length} ${people.length === 1 ? 'person' : 'people'} across ${departments.length - 1} departments.` : 'Loading the roster.'}
      </PageHeader>

      {/* ---------- Toolbar: search, sort, department chips ---------- */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" width="15" height="15" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" /></svg>
            <input
              className="field pl-11"
              placeholder="Search by name, ID, email or department"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search employees"
            />
          </div>
          <select className="field sm:w-48" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {departments.map((d) => (
            <button
              key={d}
              onClick={() => setDept(d)}
              className={cx('relative shrink-0 rounded-full border px-4 py-1.5 text-[13px] transition-colors', dept === d ? 'border-ink text-paper' : 'border-line hover:border-ink/40')}
            >
              {dept === d && <motion.span layoutId="dept-chip" className="absolute inset-0 -z-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              <span className="relative">{d}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ---------- List ---------- */}
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !people ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44" />)}
        </div>
      ) : people.length === 0 ? (
        <div className="panel">
          <Empty title="No one here yet" text="Add your first employee to get started." action={<Button onClick={() => setParams({ new: '1' })}>Add employee</Button>} />
        </div>
      ) : visible.length === 0 ? (
        <div className="panel">
          <Empty title="No matches" text="Try a different name or clear the filters." action={<Button variant="ghost" onClick={() => { setQuery(''); setDept('All') }}>Clear filters</Button>} />
        </div>
      ) : (
        <motion.ul layout className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {visible.map((p, i) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
                transition={{ duration: 0.5, ease: EASE, delay: Math.min(i * 0.03, 0.3) }}
              >
                <PersonCard person={p} onOpen={() => navigate(`/employees/${p.id}`)} onEdit={() => setEditing(p)} onDelete={() => setDeleting(p)} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      <Sheet open={adding || Boolean(editing)} onClose={closeSheet} eyebrow={editing ? 'Edit' : 'New hire'} title={editing ? editing.full_name : 'Add employee'}>
        <EmployeeForm key={editing?.id ?? 'new'} initial={editing} onSubmit={save} onCancel={closeSheet} />
      </Sheet>

      <Confirm
        open={Boolean(deleting)}
        title={`Remove ${deleting?.full_name ?? ''}?`}
        text="Their attendance history will be deleted too. This cannot be undone."
        onConfirm={remove}
        onClose={() => setDeleting(null)}
        busy={busy}
      />
    </>
  )
}

// One employee card. The whole card opens the profile,
// the small buttons edit or delete without opening it.
function PersonCard({ person, onOpen, onEdit, onDelete }) {
  return (
    <Spotlight
      className="panel group flex h-full cursor-pointer flex-col p-5 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-ink/30"
      onClick={onOpen}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
    >
      <div className="flex items-start justify-between">
        <Avatar name={person.full_name} size={48} />
        <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-mute">{person.employee_id}</span>
      </div>
      <h3 className="mt-5 truncate text-[18px] font-semibold tracking-tight">{person.full_name}</h3>
      <p className="truncate text-[13px] text-mute">{person.email}</p>

      <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
        <span className="font-serif text-[18px] italic">{person.department}</span>
        <span className="flex gap-1 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
          <IconButton label={`Edit ${person.full_name}`} onClick={onEdit}>
            <path d="M9.5 2.5l2 2L5 11H3V9l6.5-6.5z" stroke="currentColor" strokeWidth="1.3" fill="none" />
          </IconButton>
          <IconButton label={`Delete ${person.full_name}`} onClick={onDelete} danger>
            <path d="M3 4h8M5.5 4V2.5h3V4M4 4l.5 7.5h5L10 4" stroke="currentColor" strokeWidth="1.3" fill="none" />
          </IconButton>
        </span>
      </div>
    </Spotlight>
  )
}

// Small round icon button that does not trigger the card click
function IconButton({ label, onClick, danger, children }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      className={cx('grid h-8 w-8 place-items-center rounded-full border border-line bg-card transition', danger ? 'hover:border-coral hover:bg-coral hover:text-white' : 'hover:border-ink hover:bg-ink hover:text-paper')}
    >
      <svg width="14" height="14" viewBox="0 0 14 14">{children}</svg>
    </button>
  )
}
