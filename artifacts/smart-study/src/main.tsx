import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './contexts/AuthContext';
import { FocusTimerProvider } from './contexts/FocusTimerContext';
import './index.css';
import 'katex/dist/katex.min.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <FocusTimerProvider>
        <App />
      </FocusTimerProvider>
    </AuthProvider>
  </React.StrictMode>
);
