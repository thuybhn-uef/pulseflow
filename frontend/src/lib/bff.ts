import type {
  AccessoryId,
  AuthMeResponse,
  AuthMutationResponse,
  BuyFreezeResponse,
  CheckInResponse,
  ClaimQuestResponse,
  CompanionViewModel,
  DailyTaskRecord,
  DashboardViewModel,
  DrinkType,
  FocusSessionRecord,
  IntakeRecord,
  LandingViewModel,
  LiveActivityViewModel,
  OtpSentResponse,
  QuestId,
  RegisterPendingResponse,
  ShopCategory,
  ResetPasswordResponse,
  Snapshots,
  UserSettings,
} from "./types";

const EXPLICIT_BFF_URL = (process.env.NEXT_PUBLIC_BFF_URL || "").replace(/\/$/, "");
export const BFF_URL = EXPLICIT_BFF_URL || "http://localhost:3001";

function resolveBffBase(): string {
  if (EXPLICIT_BFF_URL) return EXPLICIT_BFF_URL;
  // When accessed over a public tunnel / LAN IP without NEXT_PUBLIC_BFF_URL, route via Next.js same-origin /bff proxy.
  if (typeof window !== "undefined" && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
    return "";
  }
  return "http://localhost:3001";
}

interface Envelope<T> {
  ok: boolean;
  data: T | null;
  error: { code: string; message: string; details?: unknown[] } | null;
}

export class BffError extends Error {
  constructor(public code: string, message: string, public status?: number) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const base = resolveBffBase();
  let res: Response;
  try {
    res = await fetch(`${base}/bff/v1${path}`, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
      // V4: the HttpOnly `pf_session` cookie must travel cross-origin (:3005 → :3001).
      credentials: "include",
    });
  } catch {
    throw new BffError("NETWORK_ERROR", `Cannot reach the PulseFlow BFF at ${base || window.location.origin}`);
  }
  let body: Envelope<T> | null = null;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    /* non-JSON response */
  }
  if (!res.ok || !body?.ok || body.data == null) {
    throw new BffError(body?.error?.code ?? "INTERNAL_ERROR", body?.error?.message ?? `HTTP ${res.status}`, res.status);
  }
  return body.data;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const bff = {
  landing: () => call<LandingViewModel>("/landing"),
  dashboard: () => call<DashboardViewModel>("/dashboard"),
  liveActivity: () => call<LiveActivityViewModel>("/live-activity"),
  /** `loggedAt` (ISO) back-dates a drink, e.g. this morning's coffee. */
  logIntake: (drinkType: DrinkType, volumeMl: number, customCaffeineMg?: number, customSugarG?: number, loggedAt?: string) =>
    call<Snapshots & { intake: IntakeRecord; shellsEarned: number }>(
      "/intakes",
      json("POST", { drinkType, volumeMl, customCaffeineMg, customSugarG, loggedAt }),
    ),
  deleteIntake: (id: string) =>
    call<Snapshots & { deletedId: string }>(`/intakes/${encodeURIComponent(id)}`, json("DELETE")),
  completeEyeBreak: (durationSec = 20) =>
    call<Snapshots & { eyeBreak: { id: string; durationSec: number; completedAt: string }; shellsEarned: number }>(
      "/eye-breaks/complete",
      json("POST", { durationSec }),
    ),
  updateSettings: (patch: Partial<UserSettings>) =>
    call<Snapshots & { settings: UserSettings }>("/settings", json("PATCH", patch)),
  accessory: (action: "unlock" | "equip", accessoryId: AccessoryId) =>
    call<Snapshots & { companion: CompanionViewModel }>("/companion/accessories", json("POST", { action, accessoryId })),
  // V8 Cove Shop (member-only): species, habitats & accessories
  shop: (category: ShopCategory, action: "unlock" | "equip", itemId: string) =>
    call<Snapshots & { companion: CompanionViewModel }>("/companion/shop", json("POST", { category, action, itemId })),
  completeFocus: (body: { durationMin: number; taskId?: string; taskTitle?: string; markTaskDone?: boolean }) =>
    call<Snapshots & { focusSession: FocusSessionRecord; shellsEarned: number }>("/focus/complete", json("POST", body)),
  createTask: (title: string) => call<Snapshots & { task: DailyTaskRecord }>("/tasks", json("POST", { title })),
  updateTask: (id: string, patch: { title?: string; done?: boolean }) =>
    call<Snapshots & { task: DailyTaskRecord; shellsEarned: number }>(`/tasks/${encodeURIComponent(id)}`, json("PATCH", patch)),
  deleteTask: (id: string) => call<Snapshots & { deletedId: string }>(`/tasks/${encodeURIComponent(id)}`, json("DELETE")),
  resetDay: () => call<Snapshots & { reset: true }>("/day/reset", json("POST", {})),
  // V7 progression (member-only: checkIn, buyStreakFreeze)
  checkIn: () => call<CheckInResponse>("/checkin", json("POST", {})),
  buyStreakFreeze: () => call<BuyFreezeResponse>("/streak/freeze/buy", json("POST", {})),
  claimQuest: (id: QuestId) => call<ClaimQuestResponse>(`/quests/${encodeURIComponent(id)}/claim`, json("POST", {})),
  // V4 auth
  authMe: () => call<AuthMeResponse>("/auth/me"),
  register: (body: { name: string; email: string; password: string }) =>
    call<RegisterPendingResponse>("/auth/register", json("POST", body)),
  login: (body: { email: string; password: string }) => call<AuthMutationResponse>("/auth/login", json("POST", body)),
  // V5 email OTP & password reset
  verifyEmail: (body: { email: string; code: string }) => call<AuthMutationResponse>("/auth/verify-email", json("POST", body)),
  resendVerification: (body: { email: string }) => call<OtpSentResponse>("/auth/resend-verification", json("POST", body)),
  forgotPassword: (body: { email: string }) => call<OtpSentResponse>("/auth/forgot-password", json("POST", body)),
  resetPassword: (body: { email: string; code: string; newPassword: string }) =>
    call<ResetPasswordResponse>("/auth/reset-password", json("POST", body)),
  logout: () => call<{ loggedOut: true }>("/auth/logout", json("POST", {})),
  // V12 App Store 5.1.1(v): permanently erase the signed-in member and all their data.
  deleteAccount: () => call<{ deleted: true }>("/auth/account", json("DELETE")),
  // V13 data portability (member-only): the full personal-data JSON.
  exportAccountData: async (): Promise<Record<string, unknown>> => {
    const base = resolveBffBase();
    const res = await fetch(`${base}/bff/v1/auth/export`, { cache: "no-store", credentials: "include" }).catch(() => {
      throw new BffError("NETWORK_ERROR", `Cannot reach the PulseFlow BFF at ${base || window.location.origin}`);
    });
    const body = (await res.json().catch(() => null)) as (Partial<Envelope<Record<string, unknown>>> & Record<string, unknown>) | null;
    if (!res.ok || !body || body.ok === false) {
      throw new BffError(body?.error?.code ?? "INTERNAL_ERROR", body?.error?.message ?? `HTTP ${res.status}`, res.status);
    }
    // The contract serves it as an attachment; accept either the BFF envelope or the bare JSON.
    return body.ok === true && body.data ? body.data : body;
  },
};

/** Full-page OAuth entry points (fallback when /auth/me has not answered yet). */
export const OAUTH_URL = {
  google: `${BFF_URL}/bff/v1/auth/google`,
  facebook: `${BFF_URL}/bff/v1/auth/facebook`,
} as const;
