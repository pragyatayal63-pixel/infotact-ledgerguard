import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  Receipt,
  BarChart3,
  Database,
  FileCheck2,
  Settings,
  LogOut,
  X,
  CreditCard,
} from 'lucide-react';
import type { Tenant, UserProfile } from '../../types/dashboard';

interface SidebarProps {
  activeTenant: Tenant;
  user: UserProfile;
  onLogout: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: string;
  path: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const navItems: NavItem[] = [
  { id: 'overview', path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'ledger', path: '/dashboard/ledger', label: 'Idempotent Ledger', icon: Receipt },
  { id: 'analytics', path: '/dashboard/analytics', label: 'Usage & Analytics', icon: BarChart3 },
  { id: 'pools', path: '/dashboard/db-pools', label: 'Dynamic DB Pools', icon: Database },
  { id: 'audit', path: '/dashboard/audit', label: 'Audit & Resiliency', icon: FileCheck2 },
  { id: 'settings', path: '/dashboard/settings', label: 'Engine Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTenant,
  user,
  onLogout,
  isMobileOpen,
  onCloseMobile,
}) => {
  const location = useLocation();
  const currentPath = location.pathname.replace(/\/+$/, '') || '/dashboard';

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container - Light Theme */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white border-r border-slate-200/90 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-18 px-5 flex items-center justify-between border-b border-slate-100">
          <Link
            to="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm shadow-blue-600/30 text-white group-hover:bg-blue-700 transition-colors">
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-900 text-base tracking-tight group-hover:text-blue-600 transition-colors">
                  LedgerGuard
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Multi-Tenant Billing Engine
              </p>
            </div>
          </Link>

          <button
            onClick={onCloseMobile}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Active Tenant Quick Chip */}
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                <CreditCard size={14} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {activeTenant.name}
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  {activeTenant.tier}
                </p>
              </div>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Active Isolated Cluster" />
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 px-3 py-3 overflow-y-auto space-y-1">
          <p className="px-3 pb-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === '/dashboard'
                ? currentPath === '/dashboard'
                : currentPath.startsWith(item.path);

            return (
              <Link
                key={item.id}
                to={item.path}
                onClick={onCloseMobile}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                }`}
              >
                <Icon
                  size={17}
                  className={isActive ? 'text-blue-600' : 'text-slate-400'}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Demo User Profile Card & Sign Out */}
        <div className="p-3.5 border-t border-slate-100 bg-slate-50/50">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 shadow-xs mb-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
              {user.name.split(' ').map((n) => n[0]).join('')}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.name}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{user.role}</p>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
