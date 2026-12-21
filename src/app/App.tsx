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
      {/*
        換頁不用 startTransition（React Router 預設會用）。
        上課頁的播放器每一格都發 time 事件、更新進度條（一般優先），
        換頁若是 transition，會一直被這些更新打斷、重算，機器慢時新頁面一直出不來
        （C4 在高負載時停在上課頁的原因）。換頁本來就該馬上換，不需要 transition。
      */}
      <BrowserRouter useTransitions={false}>
        <AppRoutes />
      </BrowserRouter>
    </ServicesProvider>
  );
}
