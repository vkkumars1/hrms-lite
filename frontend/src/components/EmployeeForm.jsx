import { useState } from 'react'
import { Button, Field } from './ui'
import { cx } from '../lib/utils'

const DEPARTMENTS = ['Engineering', 'Design', 'Product', 'Sales', 'Marketing', 'Finance', 'People Ops']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Checks the form before it goes to the server, so the user sees
// mistakes right away. The server still re-checks everything.
function validate(v, editing) {
  const e = {}
  if (!editing && !v.employee_id.trim()) e.employee_id = 'Employee ID is required'
  if (!v.full_name.trim()) e.full_name = 'Full name is required'
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address'
  if (!v.department.trim()) e.department = 'Pick or type a department'
  return e
}

// One form for both "add" and "edit". When editing, the Employee ID is
// locked because other records point to it.
export default function EmployeeForm({ initial, onSubmit, onCancel }) {
  const editing = Boolean(initial)
  const [values, setValues] = useState({
    employee_id: initial?.employee_id ?? '',
    full_name: initial?.full_name ?? '',
    email: initial?.email ?? '',
    department: initial?.department ?? '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const found = validate(values, editing)
    setErrors(found)
    if (Object.keys(found).length) return

    setSaving(true)
    setServerError('')
    try {
      const body = { ...values, email: values.email.trim().toLowerCase() }
      if (editing) delete body.employee_id
      await onSubmit(body)
    } catch (err) {
      // Show duplicate ID / email errors next to the right field
      const msg = err.message
      if (/employee id/i.test(msg)) setErrors({ employee_id: msg })
      else if (/email/i.test(msg)) setErrors({ email: msg })
      else setServerError(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label="Employee ID" error={errors.employee_id} hint={editing ? 'locked' : 'e.g. EMP013'}>
        <input
          className={cx('field font-mono uppercase', errors.employee_id && 'field-error')}
          value={values.employee_id}
          onChange={set('employee_id')}
          disabled={editing}
          autoFocus={!editing}
          maxLength={32}
        />
      </Field>

      <Field label="Full name" error={errors.full_name}>
        <input className={cx('field', errors.full_name && 'field-error')} value={values.full_name} onChange={set('full_name')} autoFocus={editing} maxLength={120} autoComplete="off" />
      </Field>

      <Field label="Email" error={errors.email}>
        <input type="email" className={cx('field', errors.email && 'field-error')} value={values.email} onChange={set('email')} autoComplete="off" />
      </Field>

      <Field label="Department" error={errors.department}>
        {/* Quick pick chips, or type any custom department below */}
        <div className="mb-2 flex flex-wrap gap-1.5">
          {DEPARTMENTS.map((d) => (
            <button
              type="button"
              key={d}
              onClick={() => set('department')({ target: { value: d } })}
              className={cx(
                'rounded-full border px-3 py-1 text-[12px] transition',
                values.department === d ? 'border-ink bg-ink text-paper' : 'border-line hover:border-ink/40',
              )}
            >
              {d}
            </button>
          ))}
        </div>
        <input className={cx('field', errors.department && 'field-error')} value={values.department} onChange={set('department')} placeholder="Or type your own" maxLength={60} />
      </Field>

      {serverError && <p className="rounded-xl bg-coral/10 px-4 py-3 text-sm text-coral">{serverError}</p>}

      <div className="flex gap-2 pt-2">
        <Button type="submit" loading={saving} className="flex-1">
          {editing ? 'Save changes' : 'Add to team'}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
