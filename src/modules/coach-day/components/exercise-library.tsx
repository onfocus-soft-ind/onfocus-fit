'use client'

import { useMemo, useState } from 'react'

export type LibEx = { id: number; name: string; group: string; cardio: boolean; archived: boolean }

const GROUPS = ['Legs', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core', 'Cardio']
const btn = 'rounded-xl px-3 py-2 text-sm font-semibold'

/** Coach's exercise list: browse by body part, add, edit, delete (or hide if used). */
export function ExerciseLibrary({ initial }: { initial: LibEx[] }) {
  const [list, setList] = useState(initial)
  const [group, setGroup] = useState<string>('All')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<LibEx | null>(null)
  const [msg, setMsg] = useState('')

  const shown = useMemo(
    () =>
      list
        .filter((e) => !e.archived)
        .filter((e) => group === 'All' || e.group === group)
        .filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [list, group, q],
  )
  const hidden = list.filter((e) => e.archived)

  async function save(e: LibEx) {
    const name = e.name.trim()
    if (!name) return setMsg('Please type a name.')
    const body = {
      name,
      muscleGroup: e.group,
      trackingType: e.group === 'Cardio' || e.cardio ? 'cardio' : 'strength',
      archived: false,
    }
    const res = await fetch(e.id ? `/api/exercises/${e.id}` : '/api/exercises', {
      method: e.id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    })
    if (!res.ok) return setMsg('Could not save. Try again.')
    const doc = (await res.json()).doc
    const saved: LibEx = { id: doc.id, name, group: e.group, cardio: body.trackingType === 'cardio', archived: false }
    setList((l) => (e.id ? l.map((x) => (x.id === e.id ? saved : x)) : [...l, saved]))
    setEdit(null)
    setMsg(`Saved “${name}”.`)
  }

  async function remove(e: LibEx) {
    if (!confirm(`Delete “${e.name}”?`)) return
    const res = await fetch(`/api/exercises/${e.id}`, { method: 'DELETE', credentials: 'include' })
    if (res.ok) {
      setList((l) => l.filter((x) => x.id !== e.id))
      setMsg(`Deleted “${e.name}”.`)
    } else {
      // Used in plans or past sessions: hide it instead so history stays intact.
      await setArchived(e, true)
      setMsg(`“${e.name}” is in past sessions, so it was hidden instead. You can bring it back below.`)
    }
    setEdit(null)
  }

  async function setArchived(e: LibEx, archived: boolean) {
    const res = await fetch(`/api/exercises/${e.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ archived }),
    })
    if (res.ok) setList((l) => l.map((x) => (x.id === e.id ? { ...x, archived } : x)))
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        className={`${btn} bg-[#c6f432] py-3 text-base text-black`}
        onClick={() => setEdit({ id: 0, name: '', group: group === 'All' ? 'Legs' : group, cardio: false, archived: false })}
      >
        + Add exercise
      </button>
      {msg && <p className="text-sm text-ui-fg-muted">{msg}</p>}
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search…"
        className="rounded-xl border border-white/10 bg-white/5 px-3 py-2"
      />
      <div className="flex flex-wrap gap-2">
        {['All', ...GROUPS].map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            className={`rounded-full px-3 py-1 text-sm ${group === g ? 'bg-[#c6f432] text-black' : 'bg-white/10'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <p className="text-xs text-ui-fg-muted">{shown.length} exercises</p>
      <ul className="flex flex-col divide-y divide-white/5 rounded-2xl bg-white/5">
        {shown.map((e) => (
          <li key={e.id}>
            <button className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => setEdit(e)}>
              <span>{e.name}</span>
              <span className="text-xs text-ui-fg-muted">{e.group || '—'} ✏️</span>
            </button>
          </li>
        ))}
      </ul>

      {hidden.length > 0 && (
        <details className="rounded-2xl bg-white/5 px-4 py-3">
          <summary className="text-sm text-ui-fg-muted">Hidden ({hidden.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {hidden.map((e) => (
              <li key={e.id} className="flex items-center justify-between">
                <span className="text-sm">{e.name}</span>
                <button className="text-sm font-semibold text-[#c6f432]" onClick={() => setArchived(e, false)}>
                  Bring back
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {edit && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/70" onClick={() => setEdit(null)}>
          <div className="w-full rounded-t-3xl bg-[#111] p-5 pb-8" onClick={(ev) => ev.stopPropagation()}>
            <h2 className="mb-3 text-lg font-bold">{edit.id ? 'Edit exercise' : 'New exercise'}</h2>
            <input
              autoFocus
              value={edit.name}
              onChange={(ev) => setEdit({ ...edit, name: ev.target.value })}
              placeholder="Exercise name"
              className="mb-3 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3"
            />
            <p className="mb-2 text-xs text-ui-fg-muted">Body part</p>
            <div className="mb-4 flex flex-wrap gap-2">
              {GROUPS.map((g) => (
                <button
                  key={g}
                  onClick={() => setEdit({ ...edit, group: g })}
                  className={`rounded-full px-3 py-1 text-sm ${edit.group === g ? 'bg-[#c6f432] text-black' : 'bg-white/10'}`}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className={`${btn} flex-1 bg-[#c6f432] py-3 text-black`} onClick={() => save(edit)}>
                Save
              </button>
              {edit.id ? (
                <button className={`${btn} bg-red-500/20 py-3 text-red-300`} onClick={() => remove(edit)}>
                  Delete
                </button>
              ) : null}
              <button className={`${btn} bg-white/10 py-3`} onClick={() => setEdit(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
