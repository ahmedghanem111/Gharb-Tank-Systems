import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { FloatingWhatsApp } from './FloatingWhatsApp';
import { useWebsiteSettings } from '../../hooks/useSettings';

export const PublicLayout: React.FC = () => {
  const { data: settings } = useWebsiteSettings();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F5]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {settings?.pagesVisibility?.floatingWhatsapp !== false && <FloatingWhatsApp />}
    </div>
  );
};
