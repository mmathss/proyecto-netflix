import axios from 'axios';

// La URL base ahora es dinámica desde el entorno de Vite (Puerto del Gateway: 3002)
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3002/api/v1';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de peticiones: Inyectar JWT gestionado por AuthContext/LocalStorage
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor de respuestas: Manejo global de expiración de sesión (401)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn('Sesión de usuario expirada. Limpiando estado local.');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // Podría añadirse una redirección a /login si no es gestionada externamente
    }
    return Promise.reject(error);
  }
);

export default apiClient;
