import axios, { AxiosInstance, AxiosError } from "axios"
import Config from "../../config"
import { GeneralApiProblem, getGeneralApiProblem } from "./apiProblem"
import type {
  ApiConfig,
  ApiGroupResponse,
  ApiGenericResponse,
  ApiGroupsResponse,
  ApiFetchNewSloganResponse,
  ApiInviteCodeResponse,
  ApiJoinByInviteResponse,
  ApiLoadsResponse,
  ApiScheduleResponse,
  ScheduleSlot,
  Session,
  InsightsData,
  Group,
  GroupDay,
  User,
} from "./api.types"

const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const DEFAULT_API_CONFIG: ApiConfig = {
  url: Config.API_URL,
  timeout: 10000,
}

export class Api {
  axios: AxiosInstance
  config: ApiConfig
  renewSession?: (authorization: string) => Promise<boolean>

  constructor(config: ApiConfig = DEFAULT_API_CONFIG) {
    this.config = config
    this.axios = axios.create({
      baseURL: this.config.url,
      timeout: this.config.timeout,
      headers: { Accept: "application/json" },
    })
  }

  setHeader(key: string, value: string) {
    this.axios.defaults.headers.common[key] = value
  }

  private async request<T>(
    method: "get" | "post",
    url: string,
    data?: unknown,
    retry = true,
  ): Promise<{ ok: true; data: T } | { ok: false; problem: GeneralApiProblem }> {
    const authorization = this.axios.defaults.headers.common.Authorization
    try {
      const response = method === "get" ? await this.axios.get<T>(url) : await this.axios.post<T>(url, data)
      return { ok: true, data: response.data }
    } catch (e) {
      // Only replay requests explicitly rejected by bearer middleware, never ambiguous writes.
      if (
        retry &&
        typeof authorization === "string" &&
        axios.isAxiosError(e) &&
        e.response?.headers["www-authenticate"]?.includes("invalid_token") &&
        (await this.renewSession?.(authorization))
      ) {
        return this.request<T>(method, url, data, false)
      }
      const problem = getGeneralApiProblem(e as AxiosError)
      return { ok: false, problem }
    }
  }

  async login(username: string, password: string): Promise<any> {
    const result = await this.request("post", "/account/login", { username, password })
    if (result.ok) return result.data
    throw new Error(
      result.problem.kind === "forbidden"
        ? "Invalid username or password"
        : "Couldn’t connect. Please try again.",
    )
  }

  async isUsernameAvailable(username: string): Promise<any> {
    const result = await this.request("post", "/account/isUsernameAvailable", { username })
    if (result.ok) return result.data
    throw new Error("Error checking username availability")
  }

  async register(email: string, username: string, password: string): Promise<any> {
    const result = await this.request("post", "/account/register", { email, username, password })
    if (result.ok) return result.data
    throw new Error("Error registering account")
  }

  async forgotPassword(emailUsername: string): Promise<any> {
    const result = await this.request("post", "/account/forgot-password", { emailUsername })
    if (result.ok) return result.data
    throw new Error("Error sending password reset")
  }

  validateToken(token: string) {
    return this.request("post", "/account/validate-token", { token }, false)
  }

  refreshToken(refreshToken: string) {
    return this.request<{ user: Session }>("post", "/account/refresh-token", { refreshToken }, false)
  }

  async searchGroupsByName(groupName: string): Promise<{ kind: "ok"; groups: Group[] } | GeneralApiProblem> {
    const result = await this.request<ApiGroupsResponse>("get", `/groups/${encodeURIComponent(groupName)}`)
    if (!result.ok) return result.problem
    return { kind: "ok", groups: result.data?.groups ?? [] }
  }

  async createGroup(
    groupName: string,
    passcode: string,
  ): Promise<{ kind: "ok"; group: Group | undefined } | GeneralApiProblem> {
    const result = await this.request<ApiGroupResponse>("post", `/create-group`, {
      name: groupName,
      passcode,
    })
    if (!result.ok) return result.problem
    return { kind: "ok", group: result.data?.group }
  }

  async joinGroup(
    groupId: number,
    passcode: string,
  ): Promise<{ kind: "ok"; group: Group | undefined } | GeneralApiProblem> {
    const result = await this.request<ApiGroupResponse>("post", `/join-group`, { groupId, passcode })
    if (!result.ok) return result.problem
    return { kind: "ok", group: result.data?.group }
  }

  async getProfile(): Promise<{ kind: "ok"; profile: User } | GeneralApiProblem> {
    const result = await this.request<User>("get", `/profile`)
    if (!result.ok) return result.problem
    if (!result.data?.user_id) return { kind: "bad-data" }
    return { kind: "ok", profile: result.data }
  }

  async updateLoadTime(loadTime: number): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/update-load-time`, { loadTime })
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async saveHours(days: string[], start: string, end: string, enabled: boolean) {
    const result = await this.request("post", "/preferences", { days, start, end, enabled })
    return result.ok
  }

  async getGroupDetails(
    groupId: number | undefined,
  ): Promise<{ kind: "ok"; group: Group | undefined } | GeneralApiProblem> {
    const result = await this.request<ApiGroupResponse>("get", `/group-details/${groupId}`)
    if (!result.ok) return result.problem
    return { kind: "ok", group: result.data?.group }
  }

  async leaveGroup(): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/leave-group`)
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async removeMember(memberId: number | undefined): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/remove-member`, { memberId })
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async fetchNewSlogan(): Promise<{ kind: "ok"; slogan: string | undefined } | GeneralApiProblem> {
    const result = await this.request<ApiFetchNewSloganResponse>("get", `/get-slogan`)
    if (!result.ok) return result.problem
    return { kind: "ok", slogan: result.data?.slogan }
  }

  async getLoadsHome(): Promise<{ kind: "ok"; days: GroupDay[] | undefined } | GeneralApiProblem> {
    const result = await this.request<ApiLoadsResponse>(
      "get",
      `/group-loads?timeZone=${encodeURIComponent(deviceZone())}`,
    )
    if (!result.ok) return result.problem
    return { kind: "ok", days: result.data?.days }
  }

  async getScheduleSlots(count: number, loadId?: number) {
    const result = await this.request<{ slots: ScheduleSlot[] }>("post", "/schedule/slots", {
      count,
      loadId,
      timeZone: deviceZone(),
    })
    return result.ok ? result.data.slots : null
  }

  async schedule(
    loads: { type: string }[],
    urgent: boolean,
    startTime?: string,
  ): Promise<({ kind: "ok" } & ApiScheduleResponse) | GeneralApiProblem> {
    const result = await this.request<ApiScheduleResponse>("post", `/schedule`, {
      loads,
      urgent,
      startTime,
      timeZone: deviceZone(),
    })
    if (!result.ok) return result.problem
    return { kind: "ok", ...result.data }
  }

  async reschedule(loadId: number, previousStart: string, startTime: string) {
    const result = await this.request<ApiGenericResponse>("post", "/reschedule", {
      loadId,
      previousStart,
      startTime,
      timeZone: deviceZone(),
    })
    return result.ok ? result.data.status : "error"
  }

  async deleteLoad(loadId: number): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/delete-load`, { loadId })
    if (!result.ok) return result.problem
    if (result.data?.status === "error") return { kind: "bad-data" }
    return { kind: "ok" }
  }

  async editGroup(
    groupName: string,
    slogan: string,
    avatar_id: number,
    passcode: string | undefined,
  ): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/edit-group`, {
      name: groupName,
      slogan,
      avatar_id,
      passcode,
    })
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async removeGroupPasscode(): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/remove-passcode`)
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async completeOnboarding(): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/complete-onboarding`)
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async editProfile(
    email: string,
    password: string,
    avatar_id: number,
  ): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/edit-profile`, {
      password: password || undefined,
      email: email || undefined,
      avatar: avatar_id || undefined,
    })
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }

  async getInsights(): Promise<{ kind: "ok"; insights: InsightsData } | GeneralApiProblem> {
    const result = await this.request<InsightsData>("get", `/insights`)
    if (!result.ok) return result.problem
    return { kind: "ok", insights: result.data }
  }

  async getInviteCode(groupId: number): Promise<{ kind: "ok"; inviteCode: string } | GeneralApiProblem> {
    const result = await this.request<ApiInviteCodeResponse>("get", `/group-invite-code/${groupId}`)
    if (!result.ok) return result.problem
    return { kind: "ok", inviteCode: result.data.inviteCode }
  }

  async joinGroupByInvite(
    inviteCode: string,
    passcode?: string,
  ): Promise<
    | { kind: "ok"; group?: Group; requiresPasscode?: boolean; groupId?: number; groupName?: string }
    | GeneralApiProblem
  > {
    const result = await this.request<ApiJoinByInviteResponse>("post", `/join-group-by-invite`, {
      inviteCode,
      passcode,
    })
    if (!result.ok) return result.problem
    return { kind: "ok", ...result.data }
  }

  async deleteAccount(): Promise<{ kind: "ok" } | GeneralApiProblem> {
    const result = await this.request<ApiGenericResponse>("post", `/account/delete-account`)
    if (!result.ok) return result.problem
    return { kind: "ok" }
  }
}

export const api = new Api()
