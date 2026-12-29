import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './index.css';

window.addEventListener('error', (event) => {
  const root = document.getElementById('root');
  if (root && !root.hasChildNodes()) {
    root.innerHTML = `<div style="padding:24px;font-family:sans-serif;color:#1C1917;">
      <h2 style="color:#E05A47;">Runtime Error</h2>
      <pre style="white-space:pre-wrap;background:#F8F7F4;padding:12px;border-radius:8px;border:1px solid #E7E5E4;">${event.message}</pre>
    </div>`;
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary title="Stack Attack Error">
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
