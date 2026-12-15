import { Outlet } from 'react-router-dom';
import { ToastContainer } from '../ui/ToastContainer';
import { GlobalSearchModal } from './GlobalSearchModal';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-slate-900">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <GlobalSearchModal />
      <ToastContainer />
    </div>
  );
}
