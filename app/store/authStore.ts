import { create } from "zustand"
import * as SecureStore from "expo-secure-store"
import { mmkvStorage } from "app/utils/storage"
import { api, type Session } from "app/services/api"

const STORAGE_KEY = "auth-storage"
const TOKEN_KEY = "laundry-session"
type Tokens = { authToken?: string; refreshToken?: string }
type Metadata = {
  userId?: number
  userGroupId?: number
  onboardingComplete: boolean
  onboardingStep: number
  pendingInviteCode?: string
}

function readSession(): Partial<Metadata> & Tokens {
  try {
    const raw = mmkvStorage.getString(STORAGE_KEY)
    if (!raw) return {}
    const { authToken, refreshToken, ...metadata } = JSON.parse(raw).state
    if (authToken) {
      // Remove the legacy copy only after the device keychain accepts the migration.
      SecureStore.setItem(TOKEN_KEY, JSON.stringify({ authToken, refreshToken }))
      mmkvStorage.set(STORAGE_KEY, JSON.stringify({ state: metadata, version: 1 }))
    }
    const tokens = metadata.userId ? JSON.parse(SecureStore.getItem(TOKEN_KEY) || "{}") : {}
    return { ...metadata, ...tokens }
  } catch {
    return {}
  }
}

const persisted = readSession()
// A second 403 may arrive after a parallel request has already rotated the token.
let replacedAuthorization: string | undefined
let refreshing: Promise<boolean> | undefined

interface AuthState extends Metadata, Tokens {
  signIn: (session: Session) => void
  setUserGroupId: (id?: number) => void
  setOnboardingComplete: (value: boolean) => void
  setOnboardingStep: (step: number) => void
  setPendingInviteCode: (code?: string) => void
  distributeAuthToken: () => void
  validateAndRefreshToken: () => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  ...persisted,
  onboardingComplete: persisted.onboardingComplete ?? true,
  onboardingStep: persisted.onboardingStep ?? 0,
  signIn: (session) => {
    const tokens = { authToken: session.token, refreshToken: session.refreshToken }
    SecureStore.setItem(TOKEN_KEY, JSON.stringify(tokens))
    replacedAuthorization = undefined
    api.setHeader("Authorization", `Bearer ${session.token}`)
    set({
      ...tokens,
      userId: session.userId,
      userGroupId: session.groupId ?? undefined,
      onboardingComplete: session.onboardingComplete ?? true,
    })
  },
  setUserGroupId: (userGroupId) => set({ userGroupId }),
  setOnboardingComplete: (onboardingComplete) => set({ onboardingComplete }),
  setOnboardingStep: (onboardingStep) => set({ onboardingStep }),
  setPendingInviteCode: (pendingInviteCode) => set({ pendingInviteCode }),
  distributeAuthToken: () => {
    const token = get().authToken
    if (token) api.setHeader("Authorization", `Bearer ${token}`)
  },
  validateAndRefreshToken: async () => {
    const { authToken, distributeAuthToken } = get()
    if (!authToken) return
    distributeAuthToken()
    const result = await api.validateToken(authToken)
    if (!result.ok && ["rejected", "unauthorized", "forbidden"].includes(result.problem.kind)) {
      await api.renewSession?.(`Bearer ${authToken}`)
    }
  },
  logout: () => {
    refreshing = undefined
    replacedAuthorization = undefined
    delete api.axios.defaults.headers.common.Authorization
    try {
      SecureStore.setItem(TOKEN_KEY, "")
    } catch {
      void SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {})
    }
    set({
      authToken: undefined,
      refreshToken: undefined,
      userId: undefined,
      userGroupId: undefined,
      onboardingComplete: true,
      onboardingStep: 0,
      pendingInviteCode: undefined,
    })
  },
}))

api.renewSession = async (authorization) => {
  const { authToken, refreshToken, logout, signIn } = useAuthStore.getState()
  if (!authToken) return false
  if (authorization !== `Bearer ${authToken}`) return authorization === replacedAuthorization
  if (!refreshToken) {
    logout()
    return false
  }
  if (!refreshing) {
    refreshing = api
      .refreshToken(refreshToken)
      .then((result) => {
        if (useAuthStore.getState().refreshToken !== refreshToken) return false
        if (result.ok) {
          signIn(result.data.user)
          replacedAuthorization = authorization
          return true
        }
        if (["unauthorized", "forbidden"].includes(result.problem.kind)) logout()
        return false
      })
      .catch(() => false)
      .finally(() => {
        refreshing = undefined
      })
  }
  return refreshing
}

useAuthStore.subscribe(({ userId, userGroupId, onboardingComplete, onboardingStep, pendingInviteCode }) => {
  const state = { userId, userGroupId, onboardingComplete, onboardingStep, pendingInviteCode }
  mmkvStorage.set(STORAGE_KEY, JSON.stringify({ state, version: 1 }))
})
