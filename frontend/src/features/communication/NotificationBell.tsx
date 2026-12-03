'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { relativeTime } from '@/lib/format';
import { communicationKeys, markNotificationsRead, useNotifications } from './api';

/**
 * New resources, released results and, for students, deadlines in the next two days (REQ-121).
 * The count only includes unread notifications; deadline reminders show until the work is done.
 */
export function NotificationBell() {
  const query = useNotifications();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const data = query.data;
  const unread = data?.unread ?? 0;

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const markAll = async () => {
    await markNotificationsRead();
    void queryClient.invalidateQueries({ queryKey: communicationKeys.notifications });
  };

  const empty = !data || (data.items.length === 0 && data.reminders.length === 0);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        title="Notifications"
        className={cn('relative rounded-md p-2 text-slate-700 transition-colors hover:bg-slate-100', open && 'bg-slate-100')}
      >
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex min-w-[1.1rem] items-center justify-center rounded-full bg-marker px-1 text-[11px] font-bold leading-[1.1rem] text-ink">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="pop-in absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-rule bg-white shadow-lift">
          <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
            <p className="font-bold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => void markAll()} className="text-sm font-bold text-brand-700 underline-offset-2 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          {empty ? (
            <p className="px-4 py-5 text-sm text-slate-600">Nothing new. New resources, released results and upcoming deadlines appear here.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto">
              {data.reminders.length > 0 && (
                <ul className="border-b border-rule bg-marker/15">
                  {data.reminders.map((item) => (
                    <li key={item.id}>
                      <Link href={item.link} onClick={() => setOpen(false)} className="block px-4 py-2.5 hover:bg-marker/25">
                        <span className="block text-sm font-bold text-ink">{item.title}</span>
                        <span className="block text-xs text-slate-700">Due {relativeTime(item.dueAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <ul className="divide-y divide-rule">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.link}
                      onClick={() => {
                        setOpen(false);
                        if (!item.read) void markNotificationsRead([Number(item.id)]).then(() => queryClient.invalidateQueries({ queryKey: communicationKeys.notifications }));
                      }}
                      className="block px-4 py-2.5 hover:bg-slate-50"
                    >
                      <span className={cn('block text-sm text-ink', !item.read && 'font-bold')}>{item.title}</span>
                      <span className="block text-xs text-slate-600">{relativeTime(item.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
