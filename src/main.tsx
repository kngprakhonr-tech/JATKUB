import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthProvider } from './context/AuthContext.tsx';
import { BalanceProvider } from './context/BalanceContext.tsx';
import { LanguageProvider } from './context/LanguageContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <BalanceProvider>
          <LanguageProvider>
            <App />
          </LanguageProvider>
        </BalanceProvider>
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);
