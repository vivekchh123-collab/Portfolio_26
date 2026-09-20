"use client";

import { useEffect, useState } from "react";
import { Heart, UserPlus } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

interface Toast {
  id: string;
  type: "like" | "follow";
  section: string;
  visitorName: string;
}

export default function FloatingToasts({
  targetUserId,
}: {
  targetUserId?: string;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    if (!targetUserId) return;

    // Listen to real-time updates on your profiles or a dedicated engagement table
    const channel = supabase
      .channel("public-engagement")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "engagement_events", // or your profiles table trigger
          filter: `target_user_id=eq.${targetUserId}`,
        },
        (payload) => {
          const newEvent = payload.new as {
            id: string;
            type: "like" | "follow";
            section: string;
            visitor_name?: string;
          };

          const visitorName =
            newEvent.visitor_name?.trim() ||
            (newEvent.type === "like"
              ? "Someone liked your profile"
              : "Someone followed you");

          const toastItem: Toast = {
            id: newEvent.id || Math.random().toString(),
            type: newEvent.type,
            section: newEvent.section || "About Me",
            visitorName,
          };

          setToasts((current) => [...current, toastItem]);

          // Auto-remove toast after 4 seconds
          setTimeout(() => {
            setToasts((current) =>
              current.filter((t) => t.id !== toastItem.id),
            );
          }, 4000);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [targetUserId]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900/90 dark:bg-slate-800/90 backdrop-blur-md text-white border border-slate-700 shadow-2xl animate-in slide-in-from-bottom-5 fade-in duration-300"
        >
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              toast.type === "like"
                ? "bg-rose-500/20 text-rose-400"
                : "bg-sky-500/20 text-sky-400"
            }`}
          >
            {toast.type === "like" ? (
              <Heart size={16} className="fill-rose-400" />
            ) : (
              <UserPlus size={16} />
            )}
          </div>
          <div className="text-xs">
            <p className="font-bold capitalize text-slate-300">
              New {toast.type} on {toast.section}!
            </p>
            <p className="text-white font-medium">{toast.visitorName}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
