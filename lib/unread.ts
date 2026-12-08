"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { commsApi, messagesApi } from "./api";
import { useAuth } from "./auth";

export function useUnreadCounts() {
  const { schoolId, can } = useAuth();
  const canAnnouncements = can("announcement.list");
  const canMessages = can("message.read");

  const { data } = useQuery({
    queryKey: ["unread-counts", schoolId, canAnnouncements, canMessages],
    enabled: !!schoolId,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [notifRes, annRes, msgRes] = await Promise.all([
        commsApi.listNotifications({ unread: true, pageSize: 1 }).catch(() => null),
        canAnnouncements ? commsApi.listAnnouncements({ unread: true, pageSize: 1 }).catch(() => null) : Promise.resolve(null),
        canMessages ? messagesApi.threads().catch(() => null) : Promise.resolve(null),
      ]);
      return {
        notifications: Number(notifRes?.meta?.unread ?? 0),
        announcements: Number(annRes?.meta?.unread ?? 0),
        messages: Number(msgRes?.meta?.unread ?? 0),
      };
    },
  });

  return data ?? { notifications: 0, announcements: 0, messages: 0 };
}

export function useInvalidateUnread() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["unread-counts"] });
}
