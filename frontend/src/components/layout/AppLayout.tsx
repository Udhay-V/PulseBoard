import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Post Analytics Dashboard',
  '/posts': 'Posts & Engagement Feed',
  '/users': 'User & Role Management',
  '/profile': 'Profile & Security',
};

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          onOpenMenu={() => setMobileOpen(true)}
          title={ROUTE_TITLES[pathname] || 'PulseBoard'}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
