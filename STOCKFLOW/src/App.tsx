import { useEffect } from 'react';
import { AppRoutes } from './app/routes';
import { useAuthStore } from './stores/useAuthStore';
import { useInventoryStore } from './stores/useInventoryStore';
import { useLocaleStore } from './stores/useLocaleStore';

export function App() {
  const locale = useLocaleStore((s) => s.locale);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hydrateFromApi = useInventoryStore((s) => s.hydrateFromApi);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (isAuthenticated) {
      void hydrateFromApi();
    }
  }, [isAuthenticated, hydrateFromApi]);

  return <AppRoutes />;
}

export default App;
