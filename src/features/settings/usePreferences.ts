import { useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient, useIsMutating } from "@tanstack/react-query";
import { toast } from "sonner";
import { getSession, subscribeSession } from "@/features/auth/session";
import { account, type Preferences } from "./account";

export function usePreferences() {
  const session = useSyncExternalStore(subscribeSession, getSession);
  const key = ["preferences", session.revision];
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: key,
    enabled: !!session.token,
    queryFn: account.preferences,
    refetchOnWindowFocus: "always",
  });
  const saving = useIsMutating({ mutationKey: key }) > 0;
  const save = useMutation({
    mutationKey: key,
    mutationFn: account.save,
    onMutate: async (patch) => {
      await cache.cancelQueries({ queryKey: key });
      const previous = cache.getQueryData<Preferences>(key);
      if (previous) {
        const notifications = { ...previous.notifications };
        if (patch === "reset") {
          for (const group of Object.keys(notifications) as (keyof typeof notifications)[])
            notifications[group] = true;
        } else Object.assign(notifications, patch.notifications);
        cache.setQueryData(key, {
          theme: patch === "reset" ? previous.theme : (patch.theme ?? previous.theme),
          notifications,
        });
      }
      return previous;
    },
    onError: (error, _, previous) => {
      if (getSession() !== session) return;
      cache.setQueryData(key, previous);
      toast.error(error.message);
    },
    onSuccess: (data) => {
      if (getSession() === session) cache.setQueryData(key, data);
    },
  });
  return { query, save: save.mutate, saving, signedIn: !!session.token };
}
