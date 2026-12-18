import { useCallback, useEffect, useState } from "react";
import { useToast } from "../context/ToastContext";
import { api, errorMessage } from "../lib/api";
import type { FriendRequest, UserSummary } from "../types";
import { useRealtime } from "./useRealtime";

export type FriendItem = UserSummary & { online?: boolean };

export function useFriends() {
  const { showToast } = useToast();
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [received, setReceived] = useState<FriendRequest[]>([]);
  const [sent, setSent] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [f, r] = await Promise.all([
        api.get<FriendItem[]>("/friends"),
        api.get<{ received: FriendRequest[]; sent: FriendRequest[] }>("/friends/requests"),
      ]);
      setFriends(f);
      setReceived(r.received);
      setSent(r.sent);
    } catch {
      /* keep the old data */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // A friend request or friendship changed (for example someone accepted): reload
  useRealtime("friend:update", refresh);

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      showToast(success);
      await refresh();
    } catch (e) {
      showToast(errorMessage(e), "error");
    }
  };

  return {
    friends, received, sent, loading, refresh,
    accept: (id: number) => run(() => api.post(`/friends/requests/${id}/accept`), "Friend request accepted"),
    decline: (id: number) => run(() => api.post(`/friends/requests/${id}/decline`), "Friend request declined"),
    cancel: (id: number) => run(() => api.del(`/friends/requests/${id}`), "Friend request cancelled"),
    unfriend: (userId: number) => run(() => api.del(`/friends/${userId}`), "Removed from friends"),
  };
}
