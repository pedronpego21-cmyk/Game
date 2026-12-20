import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <div style={{ position: 'fixed', right: 6, bottom: 3, fontSize: 10, opacity: 0.45, color: '#f4e8d1', pointerEvents: 'none', zIndex: 5 }}>v{__BUILD_ID__}</div>
  </React.StrictMode>
);
