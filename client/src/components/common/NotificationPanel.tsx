import React, { useEffect, useRef } from 'react';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  RotateCcw,
  CheckCheck,
  Trash2,
  X,
  BellOff,
} from 'lucide-react';
import type { NotificationItem } from '../../types/dashboard';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllAsRead: () => void;
  onMarkAsRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onClearAll: () => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllAsRead,
  onMarkAsRead,
  onDismiss,
  onClearAll,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Escape key closes notification panel
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby="notification-center-title"
      className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-96 max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200/95 py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150 focus:outline-none"
    >
      {/* Panel Header */}
      <div className="px-4 pb-3 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-lg bg-blue-50 text-blue-600">
            <Bell size={14} />
          </div>
          <h3 id="notification-center-title" className="font-bold text-slate-900 text-xs">
            Notifications
          </h3>
          {unreadCount > 0 ? (
            <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {unreadCount} unread
            </span>
          ) : (
            <span className="bg-slate-100 text-slate-500 text-[10px] font-semibold px-2 py-0.5 rounded-full">
              All caught up
            </span>
          )}
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={onMarkAllAsRead}
              title="Mark all notifications as read"
              className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-semibold cursor-pointer focus:outline-none focus:underline"
            >
              <CheckCheck size={12} />
              <span>Mark read</span>
            </button>
          )}

          {notifications.length > 0 && (
            <button
              onClick={onClearAll}
              title="Clear all notifications"
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-600 font-medium cursor-pointer transition-colors focus:outline-none"
            >
              <Trash2 size={12} />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          <button
            onClick={onClose}
            aria-label="Close notification panel"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Frontend Local State Badge */}
      <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] text-slate-500 flex items-center justify-between">
        <span>Session-local alert buffer</span>
        <span className="font-mono text-[9px] text-slate-400">Zero backend persistence</span>
      </div>

      {/* Notification List Scroll Area */}
      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
        {notifications.length === 0 ? (
          <div className="py-10 px-4 text-center text-slate-400 space-y-2">
            <div className="w-9 h-9 mx-auto rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
              <BellOff size={18} />
            </div>
            <p className="text-xs font-semibold text-slate-600">No Notifications</p>
            <p className="text-[11px] text-slate-400 max-w-[200px] mx-auto leading-relaxed">
              New transaction commits, idempotent rejections, and state rollbacks will appear here.
            </p>
          </div>
        ) : (
          notifications.map((item) => {
            const isUnread = !item.read;

            return (
              <div
                key={item.id}
                className={`p-3.5 hover:bg-slate-50 transition-colors flex items-start gap-3 relative group ${
                  isUnread ? 'bg-blue-50/40' : 'bg-white'
                }`}
              >
                {/* Status Icon */}
                <div className="mt-0.5 shrink-0">
                  {item.type === 'success' && (
                    <div className="p-1 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                      <CheckCircle2 size={13} />
                    </div>
                  )}
                  {item.type === 'alert' && (
                    <div className="p-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200">
                      <AlertTriangle size={13} />
                    </div>
                  )}
                  {item.type === 'rollback' && (
                    <div className="p-1 rounded-full bg-amber-50 text-amber-600 border border-amber-200">
                      <RotateCcw size={13} />
                    </div>
                  )}
                  {item.type === 'info' && (
                    <div className="p-1 rounded-full bg-blue-50 text-blue-600 border border-blue-200">
                      <Info size={13} />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 pr-6">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-slate-900 leading-tight truncate">
                      {item.title}
                    </p>
                    {isUnread && (
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" title="Unread" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    {item.message}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-400">
                    <span>{item.time}</span>
                    {isUnread && (
                      <>
                        <span>&bull;</span>
                        <button
                          onClick={() => onMarkAsRead(item.id)}
                          className="text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                        >
                          Mark as read
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Individual Dismiss Button */}
                <button
                  onClick={() => onDismiss(item.id)}
                  title="Dismiss notification"
                  className="absolute right-2.5 top-3 p-1 rounded text-slate-300 hover:text-slate-600 hover:bg-slate-200/60 transition-colors opacity-80 sm:opacity-0 group-hover:opacity-100 cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Summary */}
      {notifications.length > 0 && (
        <div className="px-4 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
          <span>{notifications.length} total notifications</span>
          {unreadCount > 0 && (
            <span className="text-blue-600 font-semibold">{unreadCount} requiring review</span>
          )}
        </div>
      )}
    </div>
  );
};
