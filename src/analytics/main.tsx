import React from 'react';
import ReactDOM from 'react-dom/client';
import AnalyticsApp from './AnalyticsApp';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <AnalyticsApp />
    </React.StrictMode>
  );
}
