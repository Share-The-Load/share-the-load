const test = require("node:test")
const assert = require("node:assert/strict")
const ts = require("typescript")
const { readFileSync } = require("node:fs")
const { createRequire } = require("node:module")

// Use the project's TypeScript compiler so Node can test native boundaries with mock adapters.
function loadModule(path, mocks = {}) {
  const file = require.resolve("../app/" + path + ".ts")
  const local = createRequire(file)
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2021, module: ts.ModuleKind.CommonJS },
  })
  const exports = {}
  new Function("require", "exports", outputText)(
    (id) => (Object.hasOwn(mocks, id) ? mocks[id] : local(id)),
    exports,
  )
  return exports
}
const laundry = loadModule("utils/laundry")
const now = Date.parse("2026-06-01T10:00:00-05:00")
function booking(id, start, end, owner = 1, base = now) {
  return {
    load_id: id,
    load_type: "Towels",
    loadMember: { user_id: owner },
    start_time: new Date(base + start * 60000).toISOString(),
    end_time: new Date(base + end * 60000).toISOString(),
  }
}
const all = { before: true, start: true, end: true }
test("availability chains adjacent reservations and ignores completed ones", () => {
  const active = booking(1, 0, 60)
  const next = booking(2, 60, 90, 2)
  const later = booking(3, 110, 170)
  const loads = [later, next, active, booking(4, -60, 0)]
  const status = laundry.roomStatus(loads, now)
  assert.equal(status.active, active)
  assert.equal(status.next, next)
  assert.equal(status.freeAt, now + 90 * 60000)
  const gap = laundry.roomStatus(loads, status.freeAt)
  assert.equal(gap.active, undefined)
  assert.deepEqual(gap.remaining, [later])
})
test("weekly hours distinguish disabled days and short windows", () => {
  assert.equal(laundry.minutesBetween("10:00:00", "21:00:00"), 660)
  assert.equal(laundry.minutesBetween("10:00", "10:00"), 0)
  assert.equal(laundry.minutesBetween("10:30", "11:00"), 30)
  assert.ok(laundry.minutesBetween("21:00", "10:00") < 0)
})
test("reminders respect ownership, opt-in and the current time", () => {
  const loads = [booking(1, 30, 60), booking(2, 40, 50, 2), booking(3, -10, 10)]
  assert.deepEqual(
    laundry.planReminders(loads, 1, all, now).map((r) => (r.at - now) / 60000),
    [10, 15, 30, 60],
  )
  assert.deepEqual(
    laundry.planReminders(loads, 1, { ...all, before: false, end: false }, now).map((r) => r.loadId),
    [1],
  )
})
test("only the nearest 60 alerts are scheduled", () => {
  const loads = Array.from({ length: 22 }, (_, i) => booking(i, 30 + 120 * i, 90 + 120 * i))
  const plan = laundry.planReminders(loads.reverse(), 1, all, now)
  assert.equal(plan.length, 60)
  assert.equal(plan.at(-1).loadId, 19)
})
test("moving, deleting and signing out reconcile only laundry notifications", async () => {
  const scheduled = new Set(["unrelated"])
  const delivered = new Set(["unrelated", "laundry-1-250-end-123"])
  let options
  const notifications = {
    setNotificationHandler() {},
    getPresentedNotificationsAsync: async () =>
      Array.from(delivered, (identifier) => ({ request: { identifier } })),
    dismissNotificationAsync: async (id) => delivered.delete(id),
    requestPermissionsAsync: async () => ({ granted: true }),
    SchedulableTriggerInputTypes: { DATE: "date" },
    getAllScheduledNotificationsAsync: async () => Array.from(scheduled, (identifier) => ({ identifier })),
    cancelScheduledNotificationAsync: async (id) => scheduled.delete(id),
    scheduleNotificationAsync: async (item) => scheduled.add(item.identifier),
  }
  const r = loadModule("services/reminders", {
    "expo-notifications": notifications,
    "react-native": { Platform: { OS: "ios" } },
    "../utils/storage": {
      load: () => options,
      save: (_, value) => {
        options = value
        return true
      },
    },
    "../utils/laundry": laundry,
  })
  assert.deepEqual(r.reminderOptions(1), { before: false, start: false, end: false })
  notifications.requestPermissionsAsync = async () => ({ granted: false })
  assert.equal(await r.saveReminders(1, all), false)
  assert.equal(options, undefined)
  notifications.requestPermissionsAsync = async () => ({ granted: true })
  const base = Date.now()
  r.syncReminders(1, [booking(1, 20, 60, 1, base)])
  await r.saveReminders(1, all)
  assert.equal(scheduled.size, 4)
  const old = [...scheduled].slice(1)
  r.syncReminders(1, [booking(1, 40, 80, 1, base)])
  await r.saveReminders(1, all)
  assert.ok(old.every((id) => !scheduled.has(id)))
  r.removeReminder(1)
  await r.saveReminders(1, all)
  assert.deepEqual([...scheduled], ["unrelated"])
  r.syncReminders(1, [booking(2, 40, 80, 1, base)])
  await r.saveReminders(1, all)
  assert.equal(delivered.size, 2)
  r.syncReminders(undefined, [])
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual([...delivered], ["unrelated"])
  assert.deepEqual([...scheduled], ["unrelated"])
})
function auth() {
  const secure = new Map()
  let raw = JSON.stringify({
    state: { authToken: "old", refreshToken: "refresh", userId: 1, userGroupId: 2 },
  })
  const headers = {}
  const api = { setHeader: (k, v) => (headers[k] = v), axios: { defaults: { headers: { common: headers } } } }
  const { useAuthStore } = loadModule("store/authStore", {
    "expo-secure-store": { getItem: (k) => secure.get(k), setItem: (k, v) => secure.set(k, v) },
    "app/utils/storage": { mmkvStorage: { getString: () => raw, set: (_, v) => (raw = v) } },
    "app/services/api": { api },
  })
  return { api, state: useAuthStore.getState, secure, metadata: () => JSON.parse(raw).state }
}
test("existing sessions migrate out of MMKV and survive a network outage", async () => {
  const { api, state, metadata, secure } = auth()
  assert.equal(metadata().authToken, undefined)
  assert.equal(metadata().refreshToken, undefined)
  assert.equal(metadata().userGroupId, 2)
  assert.equal(JSON.parse(secure.get("laundry-session")).authToken, "old")
  api.validateToken = async () => ({ ok: false, problem: { kind: "cannot-connect" } })
  await state().validateAndRefreshToken()
  assert.equal(state().authToken, "old")
})
test("concurrent unauthorized requests share one refresh", async () => {
  const { api, state } = auth()
  let calls = 0
  api.refreshToken = async () => {
    calls++
    return { ok: true, data: { user: { token: "new", refreshToken: "next", userId: 1, groupId: 2 } } }
  }
  assert.deepEqual(await Promise.all([api.renewSession("Bearer old"), api.renewSession("Bearer old")]), [
    true,
    true,
  ])
  assert.equal(calls, 1)
  assert.equal(state().authToken, "new")
})
test("server failure preserves login, invalid refresh clears login", async () => {
  const { api, state, secure } = auth()
  api.refreshToken = async () => ({ ok: false, problem: { kind: "server" } })
  await api.renewSession("Bearer old")
  assert.equal(state().authToken, "old")
  api.refreshToken = async () => ({ ok: false, problem: { kind: "forbidden" } })
  await api.renewSession("Bearer old")
  assert.equal(state().authToken, undefined)
  assert.ok(!secure.get("laundry-session"))
})
test("system appearance follows the OS and manual overrides are saved", () => {
  let saved,
    scheme = "light"
  const theme = loadModule("theme/colors", {
    "react-native": { useColorScheme: () => scheme, Appearance: { setColorScheme: (s) => (scheme = s) } },
    "../utils/storage": { loadString: () => saved, saveString: (_, v) => (saved = v) },
  })
  const styles = theme.themedStyles((c) => c.background)
  const light = styles()
  assert.equal(theme.appearanceMode(), "system")
  theme.setAppearance("dark")
  assert.equal(theme.appearanceMode(), "dark")
  assert.notEqual(styles(), light)
  theme.setAppearance("system")
  assert.equal(scheme, "unspecified")
  scheme = "light"
  assert.equal(styles(), light)
})

test("late bearer failures use a completed refresh only within the same session", async () => {
  const { api, state } = auth()
  api.refreshToken = async () => ({
    ok: true,
    data: { user: { token: "new", refreshToken: "next", userId: 1 } },
  })
  assert.equal(await api.renewSession("Bearer old"), true)
  assert.equal(await api.renewSession("Bearer old"), true)
  state().logout()
  state().signIn({ token: "other", refreshToken: "other-refresh", userId: 2 })
  assert.equal(await api.renewSession("Bearer old"), false)
})

test("Android back presses wait for navigation state and use the active nested screen", () => {
  let state, onBack, exited = false
  const navigation = loadModule("navigators/navigationUtilities", {
    react: { useRef: (current) => ({ current }), useEffect: (effect) => effect() },
    "react-native": {
      Platform: { OS: "android" },
      BackHandler: {
        addEventListener: (_, handler) => { onBack = handler },
        exitApp: () => { exited = true },
      },
    },
    "@react-navigation/native": {
      createNavigationContainerRef: () => ({ isReady: () => true, getRootState: () => state }),
    },
    "../config": {},
    "../utils/useIsMounted": {},
    "../utils/storage": {},
  })
  navigation.useBackButtonHandler((route) => route === "Home")
  assert.equal(onBack(), false)
  assert.equal(exited, false)
  state = { routes: [{ name: "Main", state: { routes: [{ name: "Home" }] } }] }
  assert.equal(onBack(), true)
  assert.equal(exited, true)
})

test("reservation labels preserve the local clock after an ISO round trip", () => {
  const { formatDate } = loadModule("utils/formatDate")
  const morning = new Date(2026, 5, 8, 10, 0)
  const evening = new Date(2026, 5, 8, 21, 0)
  assert.equal(formatDate(morning.toISOString(), "EEE, MMM d 'at' h:mm a"), "Mon, Jun 8 at 10:00 AM")
  assert.equal(formatDate(evening.toISOString(), "h:mm a"), "9:00 PM")
})
