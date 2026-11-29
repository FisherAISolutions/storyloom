import { useState } from 'react';
import { Link, useLocation, Outlet } from 'react-router-dom';
import { Home, Sparkles, Users, BookMarked, LogOut, CreditCard, Globe2, ChartNoAxesCombined, ShieldCheck, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/AuthContext';
import BrandMark from '@/components/BrandMark';

const authenticatedNav = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/create', label: 'Create', icon: Sparkles },
  { to: '/characters', label: 'Characters', icon: Users },
  { to: '/library', label: 'Library', icon: BookMarked },
  { to: '/community', label: 'Community', icon: Globe2 },
  { to: '/billing', label: 'Billing', icon: CreditCard },
];

export default function Layout() {
  const location = useLocation();
  const { logout, user } = useAuth();
  const visibleNav = user ? [
    ...authenticatedNav,
    ...(['owner', 'admin'].includes(user.role) ? [{ to: '/admin', label: 'Admin', icon: Settings }, { to: '/admin/ai-economics', label: 'AI economics', icon: ChartNoAxesCombined }] : []),
    ...(['owner', 'admin', 'moderator'].includes(user.role) ? [{ to: '/admin/community', label: 'Moderate', icon: ShieldCheck }] : []),
  ] : [];
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    setLogoutError('');
    try {
      await logout();
    } catch {
      setLogoutError('Could not log out. Please try again.');
    }
  };
  return (
    <div className="min-h-screen bg-[#fcfbff] text-slate-800">
      <header className="sticky top-0 z-40 border-b border-violet-100/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-4 sm:px-5">
          <BrandMark compact={false} />
          <div className="flex items-center gap-2">
          <nav className="hidden items-center gap-1 md:flex">
            {visibleNav.map(({ to, label, icon: Icon }) => {
              const active = location.pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition',
                    active ? 'bg-[#171b3f] text-white' : 'text-slate-600 hover:bg-violet-50 hover:text-violet-900'
                  )}
                >
                  <Icon className="h-4 w-4" /> {label}
                </Link>
              );
            })}
          </nav>
          {user ? (
            <button onClick={() => { void handleLogout(); }} className="rounded-full p-2 text-stone-500 hover:bg-stone-200/60 hover:text-stone-900" aria-label="Log out">
              <LogOut className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center gap-1 sm:gap-2">
              <Link to="/pricing" className="hidden rounded-full px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-200/60 sm:block">Pricing</Link>
              <Link to="/community" className="hidden rounded-full px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-200/60 md:block">Community</Link>
              <Link to="/login" className="whitespace-nowrap rounded-full px-2 py-2 text-xs font-medium text-stone-600 hover:bg-stone-200/60 sm:px-4 sm:text-sm">Log in</Link>
              <Link to="/register" className="whitespace-nowrap rounded-full bg-[#5b32d6] px-3 py-2 text-xs font-medium text-white hover:bg-[#4724b2] sm:px-4 sm:text-sm">Create account</Link>
            </div>
          )}
          </div>
        </div>
      </header>
      {logoutError && <p role="alert" className="mx-auto max-w-7xl px-5 pt-3 text-sm text-red-600">{logoutError}</p>}
      <main className="mx-auto max-w-7xl px-5 py-8 pb-24 md:pb-12">
        <Outlet />
      </main>
      <footer className="border-t border-violet-950/20 bg-[#11152f] px-5 py-9 text-sm text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div><BrandMark inverse compact className="mb-2"/><p>&copy; {new Date().getFullYear()} Immagined <span className="hidden sm:inline">&middot; Turn imagination into opportunity.</span></p></div>
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            <Link to="/pricing" className="hover:text-white">Pricing</Link>
            <Link to="/community" className="hover:text-white">Community</Link>
            {user&&<Link to="/author" className="hover:text-white">Author dashboard</Link>}
            {user&&<Link to="/purchases" className="hover:text-white">Purchased books</Link>}
            <Link to="/privacy" className="hover:text-white">Privacy</Link>
            <Link to="/terms" className="hover:text-white">Terms</Link>
            <Link to="/support" className="hover:text-white">Support</Link>
          </nav>
        </div>
      </footer>
      {user && <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-stone-200 bg-[#fdfbf7]/90 backdrop-blur-md py-2 md:hidden">
        {visibleNav.map(({ to, label, icon: Icon }) => {
          const active = location.pathname === to;
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                'flex flex-col items-center gap-1 px-3 py-1 text-[11px] font-medium transition',
                active ? 'text-stone-900' : 'text-stone-400'
              )}
            >
              <Icon className="h-5 w-5" /> {label}
            </Link>
          );
        })}
      </nav>}
    </div>
  );
}
