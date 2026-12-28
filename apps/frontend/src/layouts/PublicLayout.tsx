import React, { useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowRight, Menu, Shield, X } from 'lucide-react';
import { useAuth, getDefaultRouteForRole } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

const PUBLIC_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/features', label: 'Features' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout({ children }: { children?: React.ReactNode }) {
  const { user } = useAuth();
  const mobileDrawerRef = useRef<HTMLDialogElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openDrawer = () => {
    setDrawerOpen(true);
    mobileDrawerRef.current?.showModal();
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    mobileDrawerRef.current?.close();
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f8fafc] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 shadow-2xs backdrop-blur-md">
        <div className="grid h-0.5 w-full grid-cols-3" aria-hidden="true">
          <div className="bg-red-700" />
          <div className="bg-navy-800" />
          <div className="bg-sky-500" />
        </div>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5 focus-visible:outline-none">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-[#d94e14] shadow-2xs transition-transform group-hover:scale-105">
              <Shield className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <span className="block font-display text-base font-extrabold tracking-tight text-slate-950">
                NCC<span className="text-[#ea580c]">Desk</span>
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                Unit &amp; Portal Platform
              </span>
            </div>
          </Link>

          <nav
            aria-label="Primary public navigation"
            className="hidden items-center gap-0.5 rounded-full border border-slate-200/80 bg-slate-100/85 p-1 md:flex"
          >
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-white font-semibold text-[#d94e14] shadow-sm ring-1 ring-slate-900/5'
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-950'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              {user ? (
                <Link to={getDefaultRouteForRole(user.role)}>
                  <Button size="sm" className="rounded-full px-4">
                    <span>Open Dashboard</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button size="sm" variant="ghost">
                      Sign In
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button size="sm" className="rounded-full px-4">
                      Register Unit
                    </Button>
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="public-mobile-drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <dialog
        id="public-mobile-drawer"
        ref={mobileDrawerRef}
        aria-label="Public navigation drawer"
        className="nav-drawer"
        onClose={() => setDrawerOpen(false)}
        onClick={(e) => {
          if (e.target === mobileDrawerRef.current) {
            closeDrawer();
          }
        }}
      >
        <div className="flex h-full flex-col border-r border-slate-200 bg-white text-slate-900 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-[#d94e14]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-sm font-extrabold text-slate-950">
                NCC<span className="text-[#ea580c]">Desk</span>
              </span>
            </div>
            <button
              type="button"
              autoFocus
              onClick={closeDrawer}
              aria-label="Close navigation menu"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <nav aria-label="Mobile public navigation" className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-1">
              {PUBLIC_NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={closeDrawer}
                    className={({ isActive }) =>
                      `block rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#d94e14] font-semibold text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-2 border-t border-slate-100 p-4">
            {user ? (
              <Link to={getDefaultRouteForRole(user.role)} onClick={closeDrawer} className="block">
                <Button className="w-full rounded-full">Open Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/register" onClick={closeDrawer} className="block">
                  <Button className="w-full rounded-full">Register NCC Unit</Button>
                </Link>
                <Link to="/login" onClick={closeDrawer} className="block">
                  <Button variant="outline" className="w-full rounded-full">
                    Sign In
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </dialog>

      <main className="flex-1">{children ?? <Outlet />}</main>

      <footer className="border-t border-slate-200/80 bg-white text-slate-600">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="space-y-3 lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-[#d94e14]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-display text-base font-extrabold text-slate-950">
                NCC<span className="text-[#ea580c]">Desk</span>
              </span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-slate-500">
              Multi-tenant institutional platform built for Indian Army, Naval, and Air Wing NCC
              units across schools, colleges, and battalions.
            </p>
            <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
              <span className="h-1 w-6 rounded-full bg-[#ea580c]" />
              <span className="h-1 w-6 rounded-full bg-slate-200" />
              <span className="h-1 w-6 rounded-full bg-emerald-600" />
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-slate-900">Platform</p>
            <ul className="space-y-1.5 text-slate-500">
              <li>
                <Link to="/features" className="hover:text-[#d94e14]">
                  Capabilities
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[#d94e14]">
                  Plans &amp; Pricing
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[#d94e14]">
                  Register Unit
                </Link>
              </li>
              <li>
                <Link to="/u/1-maharashtra-bn-ncc-demo" className="hover:text-[#d94e14]">
                  Demo Unit Website
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold text-slate-900">Governance</p>
            <ul className="space-y-1.5 text-slate-500">
              <li>
                <Link to="/about" className="hover:text-[#d94e14]">
                  About &amp; Privacy
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#d94e14]">
                  Institutional Support
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#d94e14]">
                  Console Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
          NCCDesk &copy; {new Date().getFullYear()} · Unity and Discipline · Role-Isolated
          Multi-Tenant SaaS
        </div>
      </footer>
    </div>
  );
}
