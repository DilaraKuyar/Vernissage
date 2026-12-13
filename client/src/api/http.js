// One shared axios instance for the whole app. It adds the token to every request.
// NOTE: this file belongs to D. I (B) wrote a simple version so my pages can work; D can change it.
import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_KEY = 'vernissage-token';

const http = axios.create({ baseURL: API_URL });

// If the user is logged in, send the token in the Authorization header
http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the server says 401 while we had a token, the token is old: log out and go to the login page
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.assign('/login');
    }
    return Promise.reject(error);
  }
);

export default http;
