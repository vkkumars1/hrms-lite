import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import EmployeeForm from '../components/EmployeeForm'
import { CountUp, EASE, Reveal, SplitText } from '../components/fx'
import { Avatar, Button, Confirm, Empty, ErrorState, Sheet, Skeleton, StatusPill } from '../components/ui'
import { useToast } from '../components/Toast'
import { api, useApi } from '../lib/api'
import { cx, prettyDate, todayISO } from '../lib/utils'

const WEEKS = 18

// Profile page for one employee: details, totals, a calendar heatmap,
// quick marking for today and the full attendance history.
export default function EmployeeDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const { data, error, loading, reload } = useApi(
    () => Promise.all([api.employees.get(id), api.employees.stats(id), api.attendance.list({ employee_id: id })]),
    [id],
  )
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  if (error) {
    return /not found/i.test(error.message) ? (
      <div className="panel mt-10">
        <Empty title="Employee not found" text="They may have been removed." action={<Button onClick={() => navigate('/employees')}>Back to people</Button>} />
      </div>
    ) : (
      <ErrorState error={error} onRetry={reload} />
    )
  }
  if (loading && !data) return <DetailSkeleton />

  const [person, stats, records] = data
  const todayRecord = records.find((r) => r.date === todayISO())

  // Mark or change today's status in one tap
  const markToday = async (status) => {
    try {
      if (todayRecord) await api.attendance.update(todayRecord.id, status)
      else await api.attendance.mark({ employee_id: person.id, date: todayISO(), status })
      toast(`${person.full_name.split(' ')[0]} marked ${status} for today`)
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const flip = async (r) => {
    try {
      await api.attendance.update(r.id, r.status === 'present' ? 'absent' : 'present')
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const removeRecord = async (r) => {
    try {
      await api.attendance.remove(r.id)
      toast('Record deleted')
      reload({ quiet: true })
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  const removePerson = async () => {
    setBusy(true)
    try {
      await api.employees.remove(person.id)
      toast(`${person.full_name} removed`)
      navigate('/employees')
    } catch (e) {
      toast(e.message, 'error')
      setBusy(false)
    }
  }

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(person.email)
      toast('Email copied')
    } catch {
      toast('Could not copy', 'error')
    }
  }

  return (
    <>
      <button onClick={() => navigate('/employees')} className="group mb-8 inline-flex items-center gap-2 text-[13px] text-mute hover:text-ink">
        <span className="transition-transform group-hover:-translate-x-1">←</span> All people
      </button>

      {/* ---------- Hero ---------- */}
      <header className="flex flex-col gap-8 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <motion.div initial={{ scale: 0.6, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            <Avatar name={person.full_name} size={104} className="text-[34px]" />
          </motion.div>
          <div className="min-w-0">
            <p className="eyebrow">
              <span className="text-ink">{person.employee_id}</span> / {person.department}
            </p>
            <h1 className="mt-2 break-words text-[42px] font-semibold leading-[0.95] tracking-[-0.035em] sm:text-[60px]">
              <SplitText text={person.full_name} />
            </h1>
            <button onClick={copyEmail} className="mt-3 inline-flex items-center gap-2 break-all text-left text-[15px] text-mute underline decoration-line underline-offset-4 hover:text-ink hover:decoration-ink">
              {person.email}
              <span className="font-mono text-[10px] uppercase tracking-wider no-underline">copy</span>
            </button>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setEditOpen(true)}>Edit</Button>
          <Button variant="ghost" className="hover:border-coral hover:text-coral" onClick={() => setConfirmDelete(true)}>Remove</Button>
        </div>
      </header>

      {/* ---------- Numbers + today ---------- */}
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <Reveal className="panel grid grid-cols-3 divide-x divide-line lg:col-span-2">
          {[
            { label: 'Present', value: stats.total_present, cls: 'text-moss' },
            { label: 'Absent', value: stats.total_absent, cls: 'text-coral' },
            { label: 'Rate', value: stats.rate, suffix: '%' },
          ].map((s) => (
            <div key={s.label} className="p-5 sm:p-7">
              <p className="eyebrow">{s.label}</p>
              <p className={cx('mt-4 text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums sm:text-[56px]', s.cls)}>
                <CountUp value={s.value} suffix={s.suffix} />
              </p>
            </div>
          ))}
        </Reveal>

        <Reveal delay={0.08} className="panel flex flex-col justify-between gap-5 bg-ink p-6 text-paper">
          <div>
            <p className="eyebrow text-paper/50">Today</p>
            <p className="mt-2 font-serif text-[28px] leading-tight">
              {todayRecord ? (
                <>Marked <em className={todayRecord.status === 'present' ? 'text-lime' : 'text-coral'}>{todayRecord.status}</em></>
              ) : (
                <>Not marked <em className="text-lime">yet</em></>
              )}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {['present', 'absent'].map((s) => (
              <button
                key={s}
                onClick={() => markToday(s)}
                className={cx(
                  'h-11 rounded-full border text-[14px] font-medium capitalize transition',
                  todayRecord?.status === s
                    ? s === 'present' ? 'border-lime bg-lime text-ink' : 'border-coral bg-coral text-white'
                    : 'border-paper/20 hover:border-paper/60',
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </Reveal>
      </div>

      {/* ---------- Heatmap ---------- */}
      <Reveal className="panel mt-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="eyebrow">Last {WEEKS} weeks</p>
          <div className="flex items-center gap-3 text-[12px] text-mute">
            <Dot className="bg-line" /> none <Dot className="bg-moss" /> present <Dot className="bg-coral" /> absent
          </div>
        </div>
        <Heatmap records={records} />
      </Reveal>

      {/* ---------- History ---------- */}
      <Reveal className="panel mt-4 overflow-hidden">
        <div className="flex items-baseline justify-between px-6 pt-6 sm:px-8">
          <p className="eyebrow">History</p>
          <p className="font-mono text-[11px] text-mute">{records.length} records</p>
        </div>
        {records.length === 0 ? (
          <Empty title="No attendance yet" text="Use the buttons above to mark today." />
        ) : (
          <ul className="mt-4 max-h-[520px] divide-y divide-line/70 overflow-y-auto" data-lenis-prevent>
            <AnimatePresence initial={false}>
              {records.map((r) => (
                <motion.li
                  key={r.id}
                  layout
                  exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                  className="group flex items-center gap-4 px-6 py-3 sm:px-8"
                >
                  <span className="w-28 font-mono text-[13px] sm:w-40">{prettyDate(r.date)}</span>
                  <span className="hidden flex-1 text-[13px] text-mute sm:block">{prettyDate(r.date, { weekday: 'long' })}</span>
                  <span className="flex-1 sm:flex-none">
                    <StatusPill status={r.status} />
                  </span>
                  <span className="flex gap-1">
                    <button onClick={() => flip(r)} className="rounded-full border border-line px-3 py-1 text-[12px] transition hover:border-ink">
                      Flip
                    </button>
                    <button onClick={() => removeRecord(r)} className="rounded-full border border-line px-3 py-1 text-[12px] transition hover:border-coral hover:text-coral" aria-label={`Delete record for ${r.date}`}>
                      Delete
                    </button>
                  </span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Reveal>

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} eyebrow="Edit" title={person.full_name}>
        <EmployeeForm
          initial={person}
          onSubmit={async (body) => {
            await api.employees.update(person.id, body)
            toast('Profile updated')
            setEditOpen(false)
            reload({ quiet: true })
          }}
          onCancel={() => setEditOpen(false)}
        />
      </Sheet>

      <Confirm
        open={confirmDelete}
        title={`Remove ${person.full_name}?`}
        text="Their attendance history will be deleted too. This cannot be undone."
        onConfirm={removePerson}
        onClose={() => setConfirmDelete(false)}
        busy={busy}
      />
    </>
  )
}

const Dot = ({ className }) => <span className={cx('inline-block h-2.5 w-2.5 rounded-[3px]', className)} />

// Calendar grid like a contribution graph. Columns are weeks (Monday first),
// rows are days. Cells pop in one column at a time.
function Heatmap({ records }) {
  const cells = useMemo(() => {
    const byDate = Object.fromEntries(records.map((r) => [r.date, r.status]))
    const today = new Date()
    const start = new Date(today)
    // Go back to the Monday that starts the first visible week
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - (WEEKS - 1) * 7)

    return Array.from({ length: WEEKS * 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      const iso = todayISO(d)
      return { iso, status: byDate[iso], future: d > today }
    })
  }, [records])

  return (
    <div className="no-scrollbar mt-6 overflow-x-auto" data-lenis-prevent>
      <div className="flex min-w-max gap-3">
        <div className="grid grid-rows-7 gap-[5px] pt-0 font-mono text-[10px] text-mute">
          {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => (
            <span key={i} className="flex h-[16px] items-center sm:h-[18px]">{d}</span>
          ))}
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-[5px]">
          {cells.map((c, i) => (
            <motion.span
              key={c.iso}
              title={c.future ? '' : `${prettyDate(c.iso)}: ${c.status ?? 'no record'}`}
              className={cx(
                'h-[16px] w-[16px] rounded-[4px] sm:h-[18px] sm:w-[18px]',
                c.future ? 'bg-transparent' : c.status === 'present' ? 'bg-moss' : c.status === 'absent' ? 'bg-coral' : 'bg-line/70',
                c.iso === todayISO() && 'ring-2 ring-ink ring-offset-2 ring-offset-card',
              )}
              initial={{ opacity: 0, scale: 0.3 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: Math.floor(i / 7) * 0.03, ease: EASE }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-6">
        <Skeleton className="h-[104px] w-[104px] rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-14 w-2/3" />
        </div>
      </div>
      <Skeleton className="h-40" />
      <Skeleton className="h-56" />
    </div>
  )
}
