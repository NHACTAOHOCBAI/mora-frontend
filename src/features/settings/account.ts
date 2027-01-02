import { apiClient } from "@/services/api-client";
import { formatDate } from "@/lib/date-time";
import type { ApiResponse } from "@/features/chat/types";
import type { UserResponse } from "@/features/auth/types";

export const groups = {
  spaceInvitation: "Lời mời vào Space",
  spaceMembers: "Thay đổi thành viên",
  documentReady: "PDF đã sẵn sàng",
  documentFailed: "Xử lý PDF thất bại",
  studySets: "Bộ ôn tập mới",
  aiQuota: "Cảnh báo hạn mức AI",
};
export type Preferences = {
  theme: "LIGHT" | "DARK" | "SYSTEM";
  notifications: Record<keyof typeof groups, boolean>;
};
export type Patch = { theme?: Preferences["theme"]; notifications?: Partial<Preferences["notifications"]> };
export type Device = {
  id: string;
  device: string;
  current: boolean;
  impersonation: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
};
export const account = {
  preferences: async ({ signal }: { signal: AbortSignal }) =>
    (await apiClient.get<ApiResponse<Preferences>>("/users/preferences", { signal })).data.result,
  save: async (patch: Patch | "reset") =>
    (patch === "reset"
      ? await apiClient.post<ApiResponse<Preferences>>("/users/preferences/reset-notifications")
      : await apiClient.patch<ApiResponse<Preferences>>("/users/preferences", patch)
    ).data.result,
  removeAvatar: async () =>
    (await apiClient.delete<ApiResponse<UserResponse>>("/users/profile/avatar")).data.result,
  send: () => apiClient.post("/users/email-verification/send"),
  verify: (token: string) => apiClient.post("/auth/verify-email", { token }),
  devices: async () => (await apiClient.get<ApiResponse<Device[]>>("/users/sessions")).data.result,
  revoke: (id: string) => apiClient.delete("/users/sessions/" + id),
  revokeAll: (password: string) => apiClient.post("/users/sessions/revoke-all", { password }),
  logout: (token: string) =>
    apiClient.post("/auth/logout", null, { headers: { Authorization: "Bearer " + token } }),
};
export const date = (value: string) => formatDate(value);
