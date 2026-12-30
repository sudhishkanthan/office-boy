import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import FloatingDeskRoot from './components/floating/FloatingDeskRoot';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const isFloatingWidget = window.location.hash === '#floating-desk' || window.location.hash === '#floating-notification';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {isFloatingWidget ? <FloatingDeskRoot /> : <App />}
    </ErrorBoundary>
  </StrictMode>,
);
