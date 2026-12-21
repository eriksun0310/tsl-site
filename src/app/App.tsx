import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import type { AppServices } from '@/contracts/services';
import { ServicesProvider } from './services';
import { AppRoutes } from './router';

export function App({ services }: { services: AppServices }) {
  useEffect(() => {
    void services.progress.getState().hydrate();
  }, [services]);
  return (
    <ServicesProvider value={services}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ServicesProvider>
  );
}
