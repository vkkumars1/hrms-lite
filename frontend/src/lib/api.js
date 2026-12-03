import { useCallback, useEffect, useState } from 'react'

// Same origin in production, proxied by Vite in development.
const BASE = import.meta.env.VITE_API_URL || '/api'

// One place for every HTTP call. It throws an Error carrying the
// server's "detail" message so the UI can show something useful.
async function request(path, { method = 'GET', body, params } = {}) {
  const query = params
    ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null))
    : ''

  let res
  try {
    res = await fetch(BASE + path + query, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?')
  }

  if (res.status === 204) return null
  const data = await res.json().catch(() => null)

  if (!res.ok) {
    // FastAPI validation errors come back as a list, normal errors as a string
    const detail = data?.detail
    const message = Array.isArray(detail)
      ? detail.map((d) => `${d.loc?.at(-1)}: ${d.msg}`).join(', ')
      : detail || `Request failed (${res.status})`
    throw new Error(message)
  }
  return data
}

// All endpoints grouped by feature
export const api = {
  employees: {
    list: () => request('/employees'),
    get: (id) => request(`/employees/${id}`),
    stats: (id) => request(`/employees/${id}/stats`),
    create: (body) => request('/employees', { method: 'POST', body }),
    update: (id, body) => request(`/employees/${id}`, { method: 'PUT', body }),
    remove: (id) => request(`/employees/${id}`, { method: 'DELETE' }),
  },
  attendance: {
    list: (params) => request('/attendance', { params }),
    mark: (body) => request('/attendance', { method: 'POST', body }),
    rollCall: (body) => request('/attendance/roll-call', { method: 'POST', body }),
    update: (id, status) => request(`/attendance/${id}`, { method: 'PUT', body: { status } }),
    remove: (id) => request(`/attendance/${id}`, { method: 'DELETE' }),
  },
  dashboard: () => request('/dashboard/stats'),
}

// Tiny data hook: runs the loader, tracks loading and error,
// and gives back reload() so pages can refresh after a change.
export function useApi(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps)

  const reload = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const data = await run()
        setState({ data, error: null, loading: false })
      } catch (error) {
        setState((s) => ({ ...s, error, loading: false }))
      }
    },
    [run],
  )

  useEffect(() => {
    reload()
  }, [reload])

  return { ...state, reload }
}
