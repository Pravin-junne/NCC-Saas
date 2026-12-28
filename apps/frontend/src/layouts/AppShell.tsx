import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  Command,
  CreditCard,
  FileBarChart2,
  Globe,
  Home,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Search,
  Shield,
  ShieldCheck,
  Tent,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: string;
  section?: string;
}

function getNavItems(role?: string): NavItem[] {
  if (role === 'SUPER_ADMIN') {
    return [
      { to: '/super-admin', label: 'Dashboard', icon: Building2, section: 'PLATFORM GOVERNANCE' },
      { to: '/super-admin/units', label: 'Units & Onboarding', icon: ShieldCheck, section: 'PLATFORM GOVERNANCE' },
      { to: '/super-admin/websites', label: 'Unit Websites', icon: Globe, section: 'PLATFORM GOVERNANCE' },
      { to: '/super-admin/billing', label: 'Billing & Plans', icon: CreditCard, section: 'BILLING & SUPPORT' },
      { to: '/super-admin/support', label: 'Support & Audit', icon: LifeBuoy, section: 'BILLING & SUPPORT' },
    ];
  }

  if (role === 'OPERATOR') {
    return [
      { to: '/operator', label: 'Dashboard', icon: LayoutDashboard, section: 'OPERATIONS SECTION' },
      {
        to: '/operator/cadets',
        label: 'Cadets',
        icon: Users,
        requiredPermission: 'cadets.view',
        section: 'OPERATIONS SECTION',
      },
      {
        to: '/operator/attendance',
        label: 'Parades & Attendance',
        icon: ClipboardCheck,
        requiredPermission: 'attendance.view',
        section: 'OPERATIONS SECTION',
      },
      {
        to: '/operator/camps',
        label: 'Camps',
        icon: Tent,
        requiredPermission: 'camps.view',
        section: 'OPERATIONS SECTION',
      },
      {
        to: '/operator/certificates',
        label: 'Certificates',
        icon: Award,
        requiredPermission: 'certificates.view',
        section: 'TRAINING & RECORDS',
      },
      {
        to: '/operator/events',
        label: 'Events',
        icon: CalendarDays,
        requiredPermission: 'events.view',
        section: 'TRAINING & RECORDS',
      },
      {
        to: '/operator/notices',
        label: 'Notices',
        icon: Bell,
        requiredPermission: 'notices.view',
        section: 'TRAINING & RECORDS',
      },
      {
        to: '/operator/gallery',
        label: 'Gallery',
        icon: ImageIcon,
        requiredPermission: 'gallery.view',
        section: 'TRAINING & RECORDS',
      },
      { to: '/operator/library', label: 'Study Library', icon: BookOpen, section: 'TRAINING & RECORDS' },
      {
        to: '/operator/reports',
        label: 'Reports',
        icon: FileBarChart2,
        requiredPermission: 'reports.view',
        section: 'TRAINING & RECORDS',
      },
    ];
  }

  return [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, section: 'UNIT OPERATIONS' },
    { to: '/admin/cadets', label: 'Cadets', icon: Users, section: 'UNIT OPERATIONS' },
    { to: '/admin/attendance', label: 'Parades & Attendance', icon: ClipboardCheck, section: 'UNIT OPERATIONS' },
    { to: '/admin/camps', label: 'Camps', icon: Tent, section: 'UNIT OPERATIONS' },
    { to: '/admin/certificates', label: 'Certificates', icon: Award, section: 'UNIT OPERATIONS' },
    { to: '/admin/events', label: 'Events', icon: CalendarDays, section: 'PORTAL & RECORDS' },
    { to: '/admin/notices', label: 'Notices', icon: Bell, section: 'PORTAL & RECORDS' },
    { to: '/admin/gallery', label: 'Gallery', icon: ImageIcon, section: 'PORTAL & RECORDS' },
    { to: '/admin/library', label: 'Study Library', icon: BookOpen, section: 'PORTAL & RECORDS' },
    { to: '/admin/reports', label: 'Reports', icon: FileBarChart2, section: 'PORTAL & RECORDS' },
    { to: '/admin/website', label: 'Website Portal', icon: Globe, section: 'UNIT OFFICE' },
    { to: '/admin/operators', label: 'Operators & RBAC', icon: ShieldCheck, section: 'UNIT OFFICE' },
    { to: '/admin/billing', label: 'Billing & Plan', icon: CreditCard, section: 'UNIT OFFICE' },
    { to: '/admin/support', label: 'Support', icon: LifeBuoy, section: 'UNIT OFFICE' },
  ];
}

function getInitials(name?: string): string {
  if (!name) return 'NC';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function SidebarContent({
  collapsed = false,
  onNavigate,
  onLogout,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const { user, hasPermission } = useAuth();
  const items = getNavItems(user?.role).filter(
    (item) => !item.requiredPermission || hasPermission(item.requiredPermission),
  );

  const groupedSections: Array<{ title: string; links: NavItem[] }> = [];
  for (const item of items) {
    const title = item.section || 'WORKSPACE';
    const existing = groupedSections.find((g) => g.title === title);
    if (existing) {
      existing.links.push(item);
    } else {
      groupedSections.push({ title, links: [item] });
    }
  }

  const subtitle =
    user?.role === 'SUPER_ADMIN'
      ? 'Platform Super Admin'
      : user?.role === 'OPERATOR'
        ? 'Operator Console'
        : 'Unit Admin Portal';

  return (
    <div className="flex h-full flex-col border-r border-slate-200/80 bg-white text-slate-900">
      <div
        className={cn(
          'flex items-center gap-3 border-b border-slate-100 py-4',
          collapsed ? 'justify-center px-3' : 'px-5',
        )}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-[#d94e14] shadow-2xs">
          <Shield className="h-5 w-5" aria-hidden="true" />
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold tracking-tight text-slate-950">
              NCCDesk
            </p>
            <p className="truncate text-xs font-semibold text-[#d94e14]">{subtitle}</p>
          </div>
        ) : null}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Workspace navigation">
        {groupedSections.map((group) => (
          <div key={group.title}>
            {!collapsed ? (
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
            ) : null}
            <ul className="space-y-1">
              {group.links.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/admin' || item.to === '/operator' || item.to === '/super-admin'}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                          collapsed ? 'justify-center px-2' : '',
                          isActive
                            ? 'bg-[#d94e14] font-semibold text-white shadow-[0_6px_16px_-4px_rgba(217,78,20,0.45)]'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-slate-100 p-3">
        {!collapsed ? (
          <div className="flex items-center justify-between px-2 text-xs text-slate-500">
            <NavLink
              to="/account"
              onClick={onNavigate}
              className="inline-flex items-center gap-1.5 font-medium hover:text-slate-900"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Security</span>
            </NavLink>
            <NavLink
              to="/"
              onClick={onNavigate}
              className="inline-flex items-center gap-1 font-medium hover:text-slate-900"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Site</span>
            </NavLink>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onLogout}
          title={collapsed ? 'Log Out' : undefined}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-100"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed ? <span>Log Out</span> : null}
        </button>
      </div>
    </div>
  );
}

export function AppShell() {
  const drawerRef = useRef<HTMLDialogElement>(null);
  const cmdDialogRef = useRef<HTMLDialogElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();

  const openDrawer = () => drawerRef.current?.showModal();
  const closeDrawer = () => drawerRef.current?.close();

  const quickJumpItems = [
    ...getNavItems(user?.role).filter(
      (item) => !item.requiredPermission || hasPermission(item.requiredPermission),
    ),
    { to: '/account', label: 'Account & Security', icon: KeyRound },
    { to: '/', label: 'Public Platform Home', icon: Home },
  ].filter((item) => item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdQuery('');
        cmdDialogRef.current?.showModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const notificationsTarget =
    user?.role === 'SUPER_ADMIN'
      ? '/super-admin/support'
      : user?.role === 'OPERATOR'
        ? '/operator/notices'
        : '/admin/notices';

  const roleBadgeLabel =
    user?.role === 'SUPER_ADMIN'
      ? 'Super Admin'
      : user?.role === 'OPERATOR'
        ? 'Operator'
        : 'Unit Admin';

  const mobileBottomItems: NavItem[] =
    user?.role === 'SUPER_ADMIN'
      ? [
          { to: '/super-admin', label: 'Home', icon: Building2 },
          { to: '/super-admin/units', label: 'Units', icon: ShieldCheck },
          { to: '/super-admin/billing', label: 'Billing', icon: CreditCard },
          { to: '/super-admin/support', label: 'Support', icon: LifeBuoy },
        ]
      : user?.role === 'OPERATOR'
        ? [
            { to: '/operator', label: 'Home', icon: LayoutDashboard },
            { to: '/operator/cadets', label: 'Cadets', icon: Users, requiredPermission: 'cadets.view' },
            { to: '/operator/attendance', label: 'Parades', icon: ClipboardCheck, requiredPermission: 'attendance.view' },
            { to: '/operator/gallery', label: 'Gallery', icon: ImageIcon, requiredPermission: 'gallery.view' },
          ].filter((item) => !item.requiredPermission || hasPermission(item.requiredPermission))
        : [
            { to: '/admin', label: 'Home', icon: LayoutDashboard },
            { to: '/admin/cadets', label: 'Cadets', icon: Users },
            { to: '/admin/attendance', label: 'Parades', icon: ClipboardCheck },
            { to: '/admin/gallery', label: 'Gallery', icon: ImageIcon },
          ];

  return (
    <div className="flex min-h-[100dvh] bg-[#f8fafc] text-slate-900">
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 lg:block',
          sidebarCollapsed ? 'w-[4.75rem]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-[100dvh]">
          <SidebarContent collapsed={sidebarCollapsed} onLogout={() => void handleLogout()} />
        </div>
      </aside>

      <dialog
        ref={drawerRef}
        className="nav-drawer"
        aria-label="Mobile navigation drawer"
        onClick={(e) => {
          if (e.target === drawerRef.current) {
            closeDrawer();
          }
        }}
      >
        <div className="relative h-full w-full">
          <button
            type="button"
            autoFocus
            onClick={closeDrawer}
            aria-label="Close navigation menu"
            className="absolute right-3 top-3 z-10 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <SidebarContent
            onNavigate={closeDrawer}
            onLogout={() => {
              closeDrawer();
              void handleLogout();
            }}
          />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 shadow-2xs backdrop-blur-md">
          <div className="grid h-0.5 w-full grid-cols-3" aria-hidden="true">
            <div className="bg-red-700" />
            <div className="bg-navy-800" />
            <div className="bg-sky-500" />
          </div>
          <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={openDrawer}
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs hover:bg-slate-50 hover:text-slate-900 lg:inline-flex"
              >
                {sidebarCollapsed ? (
                  <ChevronsRight className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    {user?.unitName || 'Administrative Console'}
                  </span>
                  <span className="hidden shrink-0 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#d94e14] sm:inline-flex">
                    {roleBadgeLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              {user ? (
                <>
                  {user.unitSlug ? (
                    <NavLink
                      to={`/u/${user.unitSlug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-orange-200 hover:bg-orange-50/50 hover:text-[#d94e14] sm:inline-flex"
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Public Site</span>
                    </NavLink>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      setCmdQuery('');
                      cmdDialogRef.current?.showModal();
                    }}
                    aria-label="Quick jump navigation"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 md:hidden"
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCmdQuery('');
                      cmdDialogRef.current?.showModal();
                    }}
                    aria-label="Quick jump navigation"
                    className="hidden rounded-full border-slate-200 text-slate-600 md:inline-flex"
                  >
                    <Command className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Quick Jump</span>
                    <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      Ctrl K
                    </kbd>
                  </Button>

                  <NavLink
                    to={notificationsTarget}
                    aria-label="Notices and alerts"
                    className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#ea580c]"
                    />
                  </NavLink>

                  <NavLink
                    to="/account"
                    title={`${user.fullName} (${user.role}) — Account & Security`}
                    aria-label="Account and security"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-b from-[#ea580c] to-[#d94e14] font-display text-xs font-bold text-white shadow-sm transition-transform hover:scale-105"
                  >
                    {getInitials(user.fullName)}
                  </NavLink>
                </>
              ) : (
                <NavLink
                  to="/login"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </NavLink>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-24 sm:p-6 lg:pb-8">
          <Outlet />
        </main>

        {/* Mobile Bottom Quick-Navigation Bar */}
        {user ? (
          <nav
            aria-label="Mobile quick navigation"
            className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 shadow-[0_-8px_24px_-8px_rgba(15,23,42,0.12)] backdrop-blur-md lg:hidden"
            style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="mx-auto flex max-w-lg items-center justify-around gap-1">
              {mobileBottomItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin' || item.to === '/operator' || item.to === '/super-admin'}
                    className={({ isActive }) =>
                      cn(
                        'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[11px] font-medium transition-colors',
                        isActive
                          ? 'bg-orange-50 font-semibold text-[#d94e14]'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={openDrawer}
                className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>More</span>
              </button>
            </div>
          </nav>
        ) : null}
      </div>

      <dialog
        ref={cmdDialogRef}
        aria-labelledby="quick-jump-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-900/40"
        onClick={(e) => {
          if (e.target === cmdDialogRef.current) cmdDialogRef.current.close();
        }}
      >
        <div className="p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h1 id="quick-jump-title" className="text-sm font-semibold text-slate-900">
              Quick Jump Navigation
            </h1>
            <button
              type="button"
              onClick={() => cmdDialogRef.current?.close()}
              aria-label="Close quick jump"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Type a module name..."
              aria-label="Filter navigation modules"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c]"
            />
          </div>
          <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            {quickJumpItems.length === 0 ? (
              <li className="py-4 text-center text-xs text-slate-500">
                No matching modules found.
              </li>
            ) : (
              quickJumpItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <button
                      type="button"
                      onClick={() => {
                        cmdDialogRef.current?.close();
                        navigate(item.to);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-800 hover:bg-orange-50 hover:text-[#d94e14]"
                    >
                      <Icon className="h-4 w-4 text-[#d94e14]" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </dialog>
    </div>
  );
}
