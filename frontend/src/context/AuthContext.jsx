import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../api/client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const decodeToken = (token) => {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      return JSON.parse(jsonPayload);
    } catch (e) {
      return null;
    }
  };

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        const decoded = decodeToken(token);
        if (decoded) {
          setUser({ ...decoded, token });
        } else {
          localStorage.removeItem('token');
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, []);

  const login = async (email, password) => {
    const { data } = await apiClient.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    const decoded = decodeToken(data.token);
    setUser({ ...decoded, token: data.token });
    return data;
  };

  const selectProfile = async (profileId) => {
    const { data } = await apiClient.post('/auth/select-profile', { profileId });
    localStorage.setItem('token', data.token);
    const decoded = decodeToken(data.token);
    setUser({ ...decoded, token: data.token });
    return data;
  };

  const clearProfile = async () => {
    // Para simplificar, simplemente recargamos el estado del usuario sin el perfil
    // consultando el endpoint /verify que devuelve la info base.
    try {
      const { data } = await apiClient.get('/auth/verify');
      if (data.valid) {
        // Guardamos el token base (sin profileId)
        // En un sistema real, el servidor debería emitir un nuevo token "limpio"
        // Aquí simulamos removiendo el profileId del objeto descentralizado.
        setUser(prev => {
          const { profileId, profileName, isKids, ...rest } = prev;
          return { ...rest };
        });
      }
    } catch (err) {
      logout();
    }
  };

  const register = async (username, email, password) => {
    const { data } = await apiClient.post('/auth/register', { username, email, password });
    return data;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading, selectProfile, clearProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
