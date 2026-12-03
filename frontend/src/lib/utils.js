// Today's date as YYYY-MM-DD in the user's local time zone
// (toISOString would use UTC and can be off by one day in India).
export function todayISO(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// "2025-02-14" -> "14 Feb 2025". Parsed as local time on purpose.
export function prettyDate(iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', opts)
}

// "Diya Patel" -> "DP"
export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

// Picks a stable tone for a person's avatar from their name,
// so the same person always gets the same color.
const TONES = ['#D2EF5A', '#F2C7B4', '#BFD8D2', '#E9DB9A', '#C9C3E6', '#F0B7C3']
export function toneFor(name = '') {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return TONES[hash % TONES.length]
}

// Greeting based on the time of day
export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

// Turns rows into a CSV file and makes the browser download it
export function downloadCSV(filename, rows) {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

// Joins class names and drops empty ones
export const cx = (...c) => c.filter(Boolean).join(' ')
