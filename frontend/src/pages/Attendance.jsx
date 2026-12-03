import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import PageHeader from '../components/PageHeader'
import { EASE, Magnetic, listChild, listParent } from '../components/fx'
import { Avatar, Button, Empty, ErrorState, Skeleton, StatusPill } from '../components/ui'
import { useToast } from '../components/Toast'
import { api, useApi } from '../lib/api'
import { cx, downloadCSV, prettyDate, todayISO } from '../lib/utils'

const TABS = [
  { id: 'roll', label: 'Roll call' },
  { id: 'records', label: 'Records' },
]

// Attendance page with two tabs. The active tab lives in the URL
// (?tab=records) so a refresh or shared link keeps you in place.
export default function Attendance() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'records' ? 'records' : 'roll'

  return (
    <>
      <PageHeader index="03" eyebrow="Attendance" title="Who showed up" italic={['up']}>
        Take the roll for any past day in one go, or dig through the full history.
      </PageHeader>

      <div className="mb-8 inline-flex rounded-full border border-line bg-card p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'roll' ? {} : { tab: t.id }, { replace: true })}
            className={cx('relative rounded-full px-5 py-2 text-[14px] font-medium transition-colors', tab === t.id ? 'text-paper' : 'text-mute hover:text-ink')}
          >
            {tab === t.id && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
            <span className="relative">{t.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, x: tab === 'roll' ? -20 : 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: tab === 'roll' ? -20 : 20 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          {tab === 'roll' ? <RollCall /> : <Records />}
        </motion.div>
      </AnimatePresence>
    </>
  )
}

// ---------------------------------------------------------------
// Roll call: pick a day, tap present or absent for each person, save once.
// People already marked that day show their saved status.
// ---------------------------------------------------------------
function RollCall() {
  const toast = useToast()
  const navigate = useNavigate()
  const [day, setDay] = useState(todayISO())
  const [marks, setMarks] = useState({})
  const [saved, setSaved] = useState({})
  const [saving, setSaving] = useState(false)

  const { data, error, loading, reload } = useApi(
    () => Promise.all([api.employees.list(), api.attendance.list({ start_date: day, end_date: day })]),
    [day],
  )

  // When the day's data arrives, prefill the toggles with what is already saved
  useEffect(() => {
    if (!data) return
    const existing = Object.fromEntries(data[1].map((r) => [r.employee_id, r.status]))
    setSaved(existing)
    setMarks(existing)
  }, [data])

  const people = useMemo(() => (data?.[0] ?? []).slice().sort((a, b) => a.full_name.localeCompare(b.full_name)), [data])
  const counts = Object.values(marks).reduce((acc, s) => ({ ...acc, [s]: (acc[s] || 0) + 1 }), {})
  const changed = Object.entries(marks).filter(([id, s]) => saved[id] !== s)

  const setAll = (status) => setMarks(Object.fromEntries(people.map((p) => [p.id, status])))

  const save = async () => {
    setSaving(true)
    try {
      await api.attendance.rollCall({
        date: day,
        records: changed.map(([id, status]) => ({ employee_id: Number(id), status })),
      })
      toast(`Saved ${changed.length} ${changed.length === 1 ? 'mark' : 'marks'} for ${prettyDate(day)}`)
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div>
      {/* Controls */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="block sm:w-60">
          <span className="eyebrow mb-1.5 block">Day</span>
          <input type="date" className="field font-mono" value={day} max={todayISO()} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setAll('present')} disabled={!people.length}>All present</Button>
          <Button variant="ghost" size="sm" onClick={() => setAll('absent')} disabled={!people.length}>All absent</Button>
          <Button variant="ghost" size="sm" onClick={() => setMarks(saved)} disabled={!changed.length}>Reset</Button>
        </div>
      </div>

      {loading && !data ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[68px]" />)}</div>
      ) : people.length === 0 ? (
        <div className="panel">
          <Empty title="No one to mark" text="Add employees first, then come back for roll call." action={<Button onClick={() => navigate('/employees?new=1')}>Add employee</Button>} />
        </div>
      ) : (
        <motion.ul className="panel divide-y divide-line/70 overflow-hidden" variants={listParent} initial="hidden" animate="show" key={day}>
          {people.map((p) => (
            <motion.li key={p.id} variants={listChild} className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
              <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => navigate(`/employees/${p.id}`)}>
                <Avatar name={p.full_name} size={38} className="hidden xs:inline-flex" />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">{p.full_name}</span>
                  <span className="block truncate font-mono text-[11px] text-mute">{p.employee_id} / {p.department}</span>
                </span>
              </button>
              <Toggle value={marks[p.id]} onChange={(s) => setMarks((m) => ({ ...m, [p.id]: s }))} dirty={saved[p.id] !== marks[p.id] && marks[p.id] !== undefined} />
            </motion.li>
          ))}
        </motion.ul>
      )}

      {/* Sticky save bar, slides up only when there is something to save */}
      <AnimatePresence>
        {changed.length > 0 && (
          <motion.div
            className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-paper shadow-2xl lg:left-[260px]"
            initial={{ y: 120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 120, opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <p className="min-w-0 truncate text-[13px]">
              <span className="font-mono text-lime">{changed.length}</span> unsaved
              <span className="hidden text-paper/50 sm:inline"> / {counts.present || 0} present, {counts.absent || 0} absent</span>
            </p>
            <Magnetic>
              <Button variant="lime" size="sm" loading={saving} onClick={save}>Save roll call</Button>
            </Magnetic>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// Two option switch with a sliding background
function Toggle({ value, onChange, dirty }) {
  return (
    <div className={cx('relative grid w-[150px] shrink-0 grid-cols-2 rounded-full border p-1 sm:w-56', dirty ? 'border-ink' : 'border-line')}>
      {['present', 'absent'].map((s) => (
        <button key={s} onClick={() => onChange(s)} className={cx('relative h-9 rounded-full text-[12px] sm:text-[13px] font-medium capitalize transition-colors', value === s ? (s === 'present' ? 'text-ink' : 'text-white') : 'text-mute hover:text-ink')} aria-pressed={value === s}>
          {value === s && (
            <motion.span className={cx('absolute inset-0 rounded-full', s === 'present' ? 'bg-lime' : 'bg-coral')} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, ease: EASE }} />
          )}
          <span className="relative">{s}</span>
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------
// Records: filter the full history by person, date range and status.
// ---------------------------------------------------------------
function Records() {
  const toast = useToast()
  const navigate = useNavigate()
  const [filters, setFilters] = useState({ employee_id: '', start_date: '', end_date: '', status: '' })
  // Show records in pages of 25 so a long history does not freeze the screen
  const [limit, setLimit] = useState(25)
  useEffect(() => setLimit(25), [filters])

  const { data: people } = useApi(api.employees.list)
  const { data: records, error, loading, reload } = useApi(() => api.attendance.list(filters), [filters])

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }))
  const active = Object.values(filters).some(Boolean)
  const badRange = filters.start_date && filters.end_date && filters.start_date > filters.end_date

  const flip = async (r) => {
    try {
      await api.attendance.update(r.id, r.status === 'present' ? 'absent' : 'present')
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const remove = async (r) => {
    try {
      await api.attendance.remove(r.id)
      toast('Record deleted')
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const exportCSV = () => {
    downloadCSV(`attendance-${todayISO()}.csv`, [
      ['Date', 'Employee ID', 'Name', 'Department', 'Status'],
      ...records.map((r) => [r.date, r.employee.employee_id, r.employee.full_name, r.employee.department, r.status]),
    ])
  }

  return (
    <div>
      {/* Filters */}
      <div className="panel mb-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
        <select className="field" value={filters.employee_id} onChange={set('employee_id')} aria-label="Employee">
          <option value="">Everyone</option>
          {(people ?? []).map((p) => (
            <option key={p.id} value={p.id}>{p.full_name}</option>
          ))}
        </select>
        <input type="date" className={cx('field font-mono', badRange && 'field-error')} value={filters.start_date} max={todayISO()} onChange={set('start_date')} aria-label="From date" />
        <input type="date" className={cx('field font-mono', badRange && 'field-error')} value={filters.end_date} max={todayISO()} onChange={set('end_date')} aria-label="To date" />
        <select className="field" value={filters.status} onChange={set('status')} aria-label="Status">
          <option value="">Any status</option>
          <option value="present">Present</option>
          <option value="absent">Absent</option>
        </select>
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" disabled={!active} onClick={() => setFilters({ employee_id: '', start_date: '', end_date: '', status: '' })}>Clear</Button>
          <Button variant="ghost" className="flex-1" disabled={!records?.length} onClick={exportCSV}>CSV</Button>
        </div>
      </div>
      {badRange && <p className="mb-4 text-sm text-coral">The start date is after the end date.</p>}

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !records ? (
        <div className="space-y-2">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : records.length === 0 ? (
        <div className="panel">
          <Empty title="No records" text={active ? 'Nothing matches these filters.' : 'Take a roll call to create the first records.'} />
        </div>
      ) : (
        <div className={cx('panel overflow-hidden transition-opacity', loading && 'opacity-60')}>
          <div className="hidden grid-cols-[1.1fr_1.6fr_1fr_0.9fr_auto] gap-4 border-b border-line px-6 py-3 md:grid">
            {['Date', 'Employee', 'Department', 'Status', ''].map((h) => (
              <span key={h} className="eyebrow">{h}</span>
            ))}
          </div>
          <ul className="divide-y divide-line/70">
            <AnimatePresence initial={false}>
              {records.slice(0, limit).map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, x: -24, transition: { duration: 0.2 } }}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-6 md:grid-cols-[1.1fr_1.6fr_1fr_0.9fr_auto]"
                >
                  <span className="font-mono text-[13px] md:order-none">{prettyDate(r.date)}</span>
                  <span className="justify-self-end md:hidden"><StatusPill status={r.status} /></span>
                  <button className="flex min-w-0 items-center gap-3 text-left" onClick={() => navigate(`/employees/${r.employee.id}`)}>
                    <Avatar name={r.employee.full_name} size={30} />
                    <span className="truncate text-[14px] font-medium hover:underline">{r.employee.full_name}</span>
                  </button>
                  <span className="hidden truncate text-[13px] text-mute md:block">{r.employee.department}</span>
                  <span className="hidden md:block"><StatusPill status={r.status} /></span>
                  <span className="flex justify-end gap-1">
                    <button onClick={() => flip(r)} className="rounded-full border border-line px-3 py-1 text-[12px] transition hover:border-ink">Flip</button>
                    <button onClick={() => remove(r)} className="rounded-full border border-line px-3 py-1 text-[12px] transition hover:border-coral hover:text-coral" aria-label={`Delete ${r.employee.full_name} on ${r.date}`}>
                      Delete
                    </button>
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="flex items-center justify-between border-t border-line px-4 py-3 sm:px-6">
            <p className="font-mono text-[11px] text-mute">
              Showing {Math.min(limit, records.length)} of {records.length}
            </p>
            {limit < records.length && (
              <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + 25)}>Show more</Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
