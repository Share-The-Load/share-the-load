import * as Notifications from "expo-notifications"
import { Platform } from "react-native"
import { load, save } from "../utils/storage"
import { planReminders, type ReminderOptions } from "../utils/laundry"
import type { Load } from "./api/api.types"

const channelId = "laundry"
const key = (id: number) => `reminders-${id}`
export function reminderOptions(id: number): ReminderOptions {
  return { before: false, start: false, end: false, ...(load(key(id)) as ReminderOptions | null) }
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

// Serialize changes so an older calendar refresh cannot restore a cancelled alert.
let pending = Promise.resolve()
let calendar: Load[] = []
let owner: number | undefined
function reconcile(clearDelivered = false) {
  const run = pending.then(async () => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync()
    const desired = owner ? planReminders(calendar, owner, reminderOptions(owner), Date.now()) : []
    const ids = new Set(desired.map((item) => item.id))
    for (const item of scheduled) {
      if (item.identifier.startsWith("laundry-") && !ids.has(item.identifier)) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier)
      }
    }
    if (clearDelivered) {
      // Pending alarms and visible notifications are separate OS collections.
      const presented = await Notifications.getPresentedNotificationsAsync()
      for (const { request } of presented) {
        if (request.identifier.startsWith("laundry-")) {
          await Notifications.dismissNotificationAsync(request.identifier)
        }
      }
    }
    const existing = new Set(scheduled.map((item) => item.identifier))
    for (const item of desired) {
      if (existing.has(item.id) || item.at <= Date.now()) continue
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: { title: item.title, body: item.body, sound: "default", data: { loadId: item.loadId } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(item.at),
          channelId,
        },
      })
    }
  })
  pending = run.catch(() => console.warn("Could not synchronize laundry reminders"))
  return run
}

export function syncReminders(userId: number | undefined, loads: Load[]) {
  owner = userId
  calendar = loads
  void reconcile(userId === undefined).catch(() => {})
}

export function removeReminder(loadId: number) {
  calendar = calendar.filter((l) => l.load_id !== loadId)
  void reconcile().catch(() => {})
}

export async function saveReminders(userId: number, options: ReminderOptions) {
  if (Object.values(options).some(Boolean)) {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(channelId, {
        name: "Laundry reminders",
        importance: Notifications.AndroidImportance.DEFAULT,
      })
    }
    const permission = await Notifications.requestPermissionsAsync()
    if (!permission.granted) return false
  }
  if (!save(key(userId), options)) throw Error("Could not save reminder settings")
  if (owner === userId) await reconcile()
  return true
}
