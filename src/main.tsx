import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {installAntiCopyGuards} from './utils/antiCopy.ts';
import './index.css';

installAntiCopyGuards();

if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError(err) {
      console.warn('Không thể đăng ký Service Worker:', err);
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
