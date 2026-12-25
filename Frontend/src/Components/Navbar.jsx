import { Link, useLocation } from 'react-router-dom';
import { Activity, Layers } from 'lucide-react';
import useProductStore from '../Stores/useProductStore';

export default function Navbar() {
  const location = useLocation();
  const health = useProductStore((state) => state.health);

  const isBackendOk = health?.status === 'ok';
  const isPythonOk = health?.pythonService === 'connected';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5 text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <span className="text-lg font-bold tracking-tight">RaayLens</span>
              <span className="hidden text-xs text-slate-500 sm:block">
                Cross-Store Review Intelligence
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link
              to="/"
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                location.pathname === '/'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Products
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
              isBackendOk
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            API: {isBackendOk ? 'Online' : 'Offline'}
          </span>
          <span
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium sm:inline-flex ${
              isPythonOk
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-slate-100 text-slate-600'
            }`}
          >
            AI Worker: {isPythonOk ? 'Ready' : 'Offline'}
          </span>
        </div>
      </div>
    </header>
  );
}
