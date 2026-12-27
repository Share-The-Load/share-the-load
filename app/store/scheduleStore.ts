import { create } from "zustand"
import type { Load } from "app/services/api"

interface ScheduleStore {
  isScheduling: boolean
  editing?: Load
  revision: number
  openScheduler: (load?: Load) => void
  closeScheduler: () => void
  refresh: () => void
}

export const useScheduleStore = create<ScheduleStore>((set) => ({
  isScheduling: false,
  revision: 0,
  openScheduler: (editing) => set({ isScheduling: true, editing }),
  closeScheduler: () => set({ isScheduling: false, editing: undefined }),
  refresh: () => set((state) => ({ revision: state.revision + 1 })),
}))
