import React from 'react'

const COLORS = { present: '#c6f432', late: '#fbbf24', absent: '#f87171', missed: '#7f1d1d', rest: '#1b1e24', future: 'transparent' } as const

export function AttendanceCalendar({ cells }: { cells: { day: string; status: keyof typeof COLORS }[] }) {
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1.5 text-center text-[10px] text-ui-fg-muted">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((c) => (
          <div
            key={c.day}
            title={`${c.day}: ${c.status}`}
            className="flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold"
            style={{ background: COLORS[c.status], color: c.status === 'present' || c.status === 'late' ? '#0a0b0e' : '#64748b', border: c.status === 'future' ? '1px dashed #23262d' : undefined }}
          >
            {Number(c.day.slice(8))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-ui-fg-muted">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: COLORS.present }} />Attended</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: COLORS.late }} />Late</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: COLORS.missed }} />Missed</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: COLORS.rest }} />Rest day</span>
      </div>
    </div>
  )
}

/** Minimal line chart for body weight. */
export function WeightLine({ points }: { points: { date: string; kg: number }[] }) {
  if (points.length < 2) return <p className="text-sm text-ui-fg-muted">Log weight twice to see a trend.</p>
  const w = 320
  const h = 90
  const min = Math.min(...points.map((p) => p.kg)) - 0.5
  const max = Math.max(...points.map((p) => p.kg)) + 0.5
  const xy = points.map((p, i) => [(i / (points.length - 1)) * (w - 20) + 10, h - 10 - ((p.kg - min) / (max - min)) * (h - 20)])
  const first = points[0].kg
  const last = points.at(-1)!.kg
  const diff = Math.round((last - first) * 10) / 10
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-2xl font-bold">{last} kg</span>
        <span className="text-sm font-semibold" style={{ color: diff <= 0 ? '#c6f432' : '#fbbf24' }}>
          {diff > 0 ? '+' : ''}{diff} kg since {new Date(points[0].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full">
        <polyline fill="none" stroke="#c6f432" strokeWidth="2.5" strokeLinejoin="round" points={xy.map((p) => p.join(',')).join(' ')} />
        {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="#c6f432" />)}
      </svg>
    </div>
  )
}
