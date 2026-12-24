import React from 'react';
import {Bell, CheckCheck, FileText, Megaphone, AlertTriangle} from 'lucide-react';
import type {FleetNotification} from '../types';

interface NotificationsViewProps {
  notifications: FleetNotification[];
  username: string;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

function getNotifIcon(type: FleetNotification['type']) {
  switch (type) {
    case 'announcement':
      return <Megaphone className="w-4 h-4 text-[#14532D]" />;
    case 'operational_notice':
      return <AlertTriangle className="w-4 h-4 text-amber-700" />;
    default:
      return <FileText className="w-4 h-4 text-[#14532D]" />;
  }
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  username,
  onMarkRead,
  onMarkAllRead,
}) => {
  const uname = username.toLowerCase();
  const unreadCount = notifications.filter((n) => !n.readBy.includes(uname)).length;

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#111C16]">Notifications</h2>
          <p className="text-sm text-[#526359] mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread updates from dispatch` : 'All updates caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#D4DFD7] bg-white text-xs font-semibold text-[#14532D] hover:bg-[#F0FDF4] transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8E4] p-10 text-center">
          <Bell className="w-8 h-8 text-[#86998E] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#111C16]">No notifications yet</p>
          <p className="text-sm text-[#526359] mt-1">
            Report status updates, management replies, and dispatch notices will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8E4] divide-y divide-[#E2E8E4] overflow-hidden">
          {notifications.map((notif) => {
            const isUnread = !notif.readBy.includes(uname);
            return (
              <button
                key={notif.id}
                type="button"
                onClick={() => isUnread && onMarkRead(notif.id)}
                className={`w-full text-left px-4 sm:px-5 py-4 transition flex items-start gap-3.5 cursor-pointer ${
                  isUnread ? 'bg-[#F0FDF4]/60 hover:bg-[#F0FDF4]' : 'bg-white hover:bg-[#F8FAF9]'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-[#EBF1EC] flex items-center justify-center shrink-0 mt-0.5">
                  {getNotifIcon(notif.type)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm leading-snug ${isUnread ? 'font-bold text-[#111C16]' : 'font-semibold text-[#35463D]'}`}>
                      {notif.title}
                    </p>
                    {isUnread && (
                      <span className="text-[11px] font-semibold text-[#14532D] shrink-0">Unread</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#526359] leading-relaxed">{notif.message}</p>
                  <p className="mt-2 text-xs text-[#6E8075] tabular-nums">
                    {new Date(notif.createdAt).toLocaleDateString()} ·{' '}
                    {new Date(notif.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    {notif.relatedRef ? ` · ${notif.relatedRef}` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
