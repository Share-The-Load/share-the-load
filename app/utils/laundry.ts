import type { Load } from "../services/api/api.types"

export const reminderLabels = {
  before: "15 minutes before",
  start: "At the start",
  end: "At the end",
}
export type ReminderOptions = Record<keyof typeof reminderLabels, boolean>

export function planReminders(loads: Load[], userId: number, settings: ReminderOptions, now: number) {
  return loads
    .filter((load) => load.loadMember.user_id === userId)
    .flatMap((load) => {
      const start = Date.parse(load.start_time)
      const end = Date.parse(load.end_time)
      return (["before", "start", "end"] as const)
        .filter((kind) => settings[kind])
        .map((kind) => {
          const at = kind === "end" ? end : kind === "start" ? start : start - 15 * 60000
          return {
            id: `laundry-${userId}-${load.load_id}-${kind}-${at}`,
            at,
            loadId: load.load_id,
            title:
              kind === "end"
                ? "Laundry time is up"
                : kind === "start"
                  ? "Your turn to do laundry"
                  : "Laundry in 15 minutes",
            body:
              kind === "end"
                ? `Your ${load.load_type} reservation is ending. Please free up the machine.`
                : `Your ${load.load_type} reservation ${kind === "start" ? "starts now." : "starts in 15 minutes."}`,
          }
        })
    })
    .filter((item) => item.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, 60)
}

export function roomStatus(loads: Load[], now: number) {
  const remaining = loads
    .filter((l) => Date.parse(l.end_time) > now)
    .sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))
  const active = remaining.find((l) => Date.parse(l.start_time) <= now)
  let freeAt = now
  for (const load of remaining) {
    if (Date.parse(load.start_time) > freeAt) break
    freeAt = Math.max(freeAt, Date.parse(load.end_time))
  }
  return { active, freeAt, next: remaining.find((l) => Date.parse(l.start_time) > now), remaining }
}

export function minutesBetween(start: string, end: string) {
  const minutes = (t: string) => Number(t.split(":")[0]) * 60 + Number(t.split(":")[1])
  return minutes(end) - minutes(start)
}
