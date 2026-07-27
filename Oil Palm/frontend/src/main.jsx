import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import axios from 'axios'

// Set axios defaults
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/api\/?$/, '');
axios.defaults.baseURL = apiBaseUrl;

if (import.meta.env.PROD) {
  console.info(`Palm Inventory API base: ${apiBaseUrl || '(same origin)'}`);
}

// Interceptor for Auth
axios.interceptors.request.use((config) => {
  const authData = localStorage.getItem('palm-auth-storage');
  if (authData) {
    const { state } = JSON.parse(authData);
    if (state.token) {
      config.headers.Authorization = `Bearer ${state.token}`;
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
