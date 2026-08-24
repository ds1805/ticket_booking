import axios from 'axios';

const api = axios.create({
  baseURL: '/api'
});

// Interceptor to inject JWT token into requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('eventhub_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export default api;
