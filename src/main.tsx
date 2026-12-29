import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {applyUiThemeToDocument, loadUiThemeConfig} from './utils/uiThemeStore';

applyUiThemeToDocument(loadUiThemeConfig());

createRoot(document.getElementById('root')!).render(<App />);
