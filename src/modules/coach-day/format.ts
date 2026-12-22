/** 45 → "45s", 600 → "10 min", 630 → "10:30". Long efforts read better in minutes. */
export const fmtDuration = (sec: number) =>
  sec < 120 ? `${sec}s` : sec % 60 === 0 ? `${sec / 60} min` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
