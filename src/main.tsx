import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {KboxAccessManagerApp} from './components/KboxAccessManagerApp.tsx';
import {KboxRemoteApp} from './components/KboxRemoteApp.tsx';
import './index.css';
import {applyUiThemeToDocument, loadUiThemeConfig} from './utils/uiThemeStore';

applyUiThemeToDocument(loadUiThemeConfig());

function getAppRoute(): 'studio' | 'remote' | 'access' {
  if (typeof window === 'undefined') return 'studio';
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  if (
    path === '/access' ||
    path.startsWith('/access/') ||
    params.get('mode') === 'access'
  ) {
    return 'access';
  }
  if (
    path === '/remote' ||
    path.startsWith('/remote/') ||
    params.get('mode') === 'remote' ||
    params.has('room') ||
    params.has('lan') ||
    params.has('host')
  ) {
    return 'remote';
  }
  return 'studio';
}

const route = getAppRoute();

createRoot(document.getElementById('root')!).render(
  route === 'access' ? (
    <KboxAccessManagerApp />
  ) : route === 'remote' ? (
    <KboxRemoteApp />
  ) : (
    <App />
  )
);
