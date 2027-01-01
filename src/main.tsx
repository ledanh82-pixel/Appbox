import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {KboxRemoteApp} from './components/KboxRemoteApp.tsx';
import './index.css';
import {applyUiThemeToDocument, loadUiThemeConfig} from './utils/uiThemeStore';

applyUiThemeToDocument(loadUiThemeConfig());

function isStandaloneRemoteRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  if (path === '/remote' || path.startsWith('/remote/')) return true;
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('mode') === 'remote' ||
    params.has('room') ||
    params.has('lan') ||
    params.has('host')
  );
}

createRoot(document.getElementById('root')!).render(
  isStandaloneRemoteRoute() ? <KboxRemoteApp /> : <App />
);
