import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'   // ← Tailwind (главное!)
import './App.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Регистрация Service Worker (путь с /subzero/ для GitHub Pages)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/subzero/service-worker.js')
      .then((registration) => {
        console.log('SW зарегистрирован:', registration.scope);
      })
      .catch((error) => {
        console.log('SW регистрация не удалась:', error);
      });
  });
}