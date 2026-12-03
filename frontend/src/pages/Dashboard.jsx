import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageHeader from '../components/PageHeader'
import { CountUp, EASE, Magnetic, Reveal, Spotlight, listChild, listParent } from '../components/fx'
import { Avatar, Button, Empty, ErrorState, Skeleton } from '../components/ui'
import { api, useApi } from '../lib/api'
import { cx, greeting, prettyDate, todayISO } from '../lib/utils'

// Overview page: today's numbers, a 14 day chart, departments and
// a ranking of attendance rate per person. All from one API call.
export default function Dashboard() {
  const navigate = useNavigate()
  const { data, error, loading, reload } = useApi(api.dashboard)

  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <>
      <PageHeader
        index="01"
        eyebrow="Overview"
        title={`${greeting()}, admin`}
        italic={['admin']}
        aside={<Clock />}
      >
        Here is how the team is doing today. Numbers update every time you take a roll call.
      </PageHeader>

      {loading || !data ? <DashboardSkeleton /> : data.total_employees === 0 ? (
        <div className="panel">
          <Empty
            title="Your team is empty"
            text="Add your first employee and this page will come alive with numbers."
            action={<Button onClick={() => navigate('/employees?new=1')}>Add an employee</Button>}
          />
        </div>
      ) : (
        <Content data={data} />
      )}
    </>
  )
}

// Everything below the header once data is ready
function Content({ data }) {
  const navigate = useNavigate()
  const marked = data.present_count_today + data.absent_count_today
  const ratePct = data.total_employees ? Math.round((data.present_count_today / data.total_employees) * 100) : 0

  const cards = [
    { label: 'Team size', value: data.total_employees, note: `${data.departments.length} departments` },
    { label: 'Present today', value: data.present_count_today, note: `${ratePct}% of the team`, tone: 'moss' },
    { label: 'Absent today', value: data.absent_count_today, note: 'Marked as absent', tone: 'coral' },
    { label: 'Not marked', value: data.unmarked_today, note: `${data.total_attendance_records} records all time` },
  ]

  return (
    <div className="space-y-6">
      {/* ---------- Stat cards ---------- */}
      <motion.div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" variants={listParent} initial="hidden" animate="show">
        {cards.map((c) => (
          <motion.div key={c.label} variants={listChild}>
            <Spotlight className="panel h-full p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <p className="eyebrow">{c.label}</p>
                {c.tone && <span className={cx('h-2 w-2 rounded-full', c.tone === 'moss' ? 'bg-moss' : 'bg-coral')} />}
              </div>
              <p className="mt-6 text-[44px] font-semibold leading-none tracking-[-0.04em] tabular-nums sm:text-[56px]">
                <CountUp value={c.value} />
              </p>
              <p className="mt-2 text-[13px] text-mute">{c.note}</p>
            </Spotlight>
          </motion.div>
        ))}
      </motion.div>

      {/* ---------- Today ring + roll call call to action ---------- */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Reveal className="panel relative overflow-hidden bg-ink p-6 text-paper sm:p-8 lg:col-span-2">
          <p className="eyebrow text-paper/50">Today / {prettyDate(todayISO(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <div className="mt-6 flex items-center gap-6">
            <Ring present={data.present_count_today} absent={data.absent_count_today} total={data.total_employees} />
            <div className="space-y-3 text-[14px]">
              <Legend color="bg-lime" label="Present" value={data.present_count_today} />
              <Legend color="bg-coral" label="Absent" value={data.absent_count_today} />
              <Legend color="bg-paper/20" label="Waiting" value={data.unmarked_today} />
            </div>
          </div>
          <p className="mt-8 font-serif text-[26px] leading-tight">
            {marked === data.total_employees ? (
              <>Everyone is <em className="text-lime">accounted for.</em></>
            ) : (
              <>{data.unmarked_today} {data.unmarked_today === 1 ? 'person is' : 'people are'} still <em className="text-lime">unmarked.</em></>
            )}
          </p>
          <Magnetic className="mt-6">
            <Button variant="lime" onClick={() => navigate('/attendance')}>
              Take roll call
              <span aria-hidden>→</span>
            </Button>
          </Magnetic>
        </Reveal>

        <Reveal delay={0.08} className="panel p-6 sm:p-8 lg:col-span-3">
          <div className="flex items-baseline justify-between">
            <p className="eyebrow">Last 14 days</p>
            <div className="flex gap-4 text-[12px] text-mute">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-ink" />Present</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-coral" />Absent</span>
            </div>
          </div>
          <Trend days={data.trend} />
        </Reveal>
      </div>

      {/* ---------- Department ticker ---------- */}
      <Reveal className="overflow-hidden border-y border-line py-4">
        <div className="marquee flex w-max gap-10 whitespace-nowrap">
          {[...data.departments, ...data.departments, ...data.departments, ...data.departments].map((d, i) => (
            <span key={i} className="flex items-baseline gap-3">
              <span className="font-serif text-3xl italic">{d.name}</span>
              <span className="font-mono text-xs text-mute">{String(d.count).padStart(2, '0')}</span>
              <span className="text-line">*</span>
            </span>
          ))}
        </div>
      </Reveal>

      {/* ---------- Departments + people ranking ---------- */}
      <div className="grid gap-4 lg:grid-cols-5">
        <Reveal className="panel p-6 sm:p-8 lg:col-span-2">
          <p className="eyebrow">Headcount by department</p>
          <ul className="mt-6 space-y-4">
            {data.departments.map((d, i) => (
              <li key={d.name}>
                <div className="flex justify-between text-[14px]">
                  <span>{d.name}</span>
                  <span className="font-mono text-mute">{d.count}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line/60">
                  <motion.div
                    className="h-full rounded-full bg-ink"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${(d.count / data.total_employees) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.1, ease: EASE, delay: i * 0.06 }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.08} className="panel overflow-hidden lg:col-span-3">
          <div className="flex items-baseline justify-between px-6 pt-6 sm:px-8 sm:pt-8">
            <p className="eyebrow">Attendance rate</p>
            <p className="font-mono text-[11px] text-mute">All time</p>
          </div>
          <ul className="mt-4 divide-y divide-line/70">
            {[...data.people]
              .sort((a, b) => b.rate - a.rate || b.total_days - a.total_days)
              .map((p, i) => (
                <li key={p.employee_id}>
                  <button
                    onClick={() => navigate(`/employees/${p.employee_id}`)}
                    className="group flex w-full items-center gap-4 px-6 py-3.5 text-left transition-colors hover:bg-paper/70 sm:px-8"
                  >
                    <span className="w-5 font-mono text-[11px] text-mute">{String(i + 1).padStart(2, '0')}</span>
                    <Avatar name={p.full_name} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium transition-transform duration-300 group-hover:translate-x-1">{p.full_name}</span>
                      <span className="block truncate text-[12px] text-mute">
                        {p.department} / {p.total_present} of {p.total_days} days
                      </span>
                    </span>
                    <span className="hidden w-28 sm:block">
                      <span className="block h-1 overflow-hidden rounded-full bg-line/60">
                        <motion.span
                          className={cx('block h-full rounded-full', p.rate >= 85 ? 'bg-moss' : p.rate >= 70 ? 'bg-ink' : 'bg-coral')}
                          initial={{ width: 0 }}
                          whileInView={{ width: `${p.rate}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 1, ease: EASE }}
                        />
                      </span>
                    </span>
                    <span className="w-12 text-right font-mono text-[14px] tabular-nums">{p.total_days ? `${p.rate}%` : '--'}</span>
                  </button>
                </li>
              ))}
          </ul>
        </Reveal>
      </div>
    </div>
  )
}

// Ticking clock shown in the header
function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="text-left md:text-right">
      <p className="font-mono text-[34px] leading-none tabular-nums tracking-tight sm:text-[40px]">
        {now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        <span className="text-mute">:{String(now.getSeconds()).padStart(2, '0')}</span>
      </p>
      <p className="eyebrow mt-2">{now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
    </div>
  )
}

// Donut made of two SVG arcs that draw themselves in
function Ring({ present, absent, total }) {
  const r = 52
  const c = 2 * Math.PI * r
  const p = total ? present / total : 0
  const a = total ? absent / total : 0
  return (
    <div className="relative h-[132px] w-[132px] shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(236,233,226,0.12)" strokeWidth="10" />
        <motion.circle
          cx="60" cy="60" r={r} fill="none" stroke="#D2EF5A" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}
        />
        <motion.circle
          cx="60" cy="60" r={r} fill="none" stroke="#E85D3F" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${c * a} ${c}`}
          strokeDashoffset={-c * p}
          initial={{ opacity: 0 }}
          animate={{ opacity: a ? 1 : 0 }}
          transition={{ duration: 0.6, delay: 1.2 }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[30px] font-semibold leading-none tabular-nums"><CountUp value={Math.round(p * 100)} suffix="%" /></p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-paper/50">present</p>
        </div>
      </div>
    </div>
  )
}

function Legend({ color, label, value }) {
  return (
    <p className="flex items-center gap-3">
      <span className={cx('h-2.5 w-2.5 rounded-full', color)} />
      <span className="w-16 text-paper/60">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </p>
  )
}

// Stacked bar chart drawn with plain divs. Each bar grows from the floor,
// hovering a day shows its exact numbers.
function Trend({ days }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...days.map((d) => d.present + d.absent))
  const shown = hover ?? days[days.length - 1]

  return (
    <div className="mt-6">
      <p className="text-[14px] text-mute">
        <span className="font-medium text-ink">{prettyDate(shown.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        {'  '}
        <span className="font-mono">{shown.present} present / {shown.absent} absent</span>
      </p>
      <div className="mt-4 flex h-44 items-end gap-1.5 sm:gap-2" onMouseLeave={() => setHover(null)}>
        {days.map((d, i) => {
          const total = d.present + d.absent
          return (
            <button
              key={d.date}
              className="group flex h-full flex-1 flex-col justify-end"
              onMouseEnter={() => setHover(d)}
              onFocus={() => setHover(d)}
              aria-label={`${d.date}: ${d.present} present, ${d.absent} absent`}
            >
              <motion.div
                className="flex w-full flex-col justify-end overflow-hidden rounded-md"
                initial={{ height: 0 }}
                whileInView={{ height: `${Math.max((total / max) * 100, 3)}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, ease: EASE, delay: i * 0.035 }}
              >
                <div className={cx('w-full transition-opacity', total ? 'bg-coral' : '')} style={{ flexGrow: d.absent }} />
                <div
                  className={cx('w-full transition-colors', total ? (hover === d ? 'bg-moss' : 'bg-ink') : 'bg-line')}
                  style={{ flexGrow: total ? d.present : 1, minHeight: total ? 0 : 4 }}
                />
              </motion.div>
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-mute">
        <span>{prettyDate(days[0].date, { day: 'numeric', month: 'short' })}</span>
        <span>Today</span>
      </div>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80 lg:col-span-3" />
      </div>
    </div>
  )
}
