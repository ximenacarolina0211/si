import { createContext, useContext, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchUserInfo, loginRequest, registerRequest, googleAuthRequest } from '../services/api.js';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('authToken'));
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery({
    queryKey: ['user'],
    queryFn: fetchUserInfo,
    enabled: !!token,
    retry: false,
    onError: () => {
      // Si hay error al obtener el usuario, limpiar el token
      setToken(null);
      localStorage.removeItem('authToken');
    },
  });

  const login = async (credentials) => {
    try {
      const response = await loginRequest(credentials);
      setToken(response.token);
      localStorage.setItem('authToken', response.token);
      queryClient.setQueryData(['user'], response.user);
      return response;
    } catch (error) {
      throw error;
    }
  };

  const register = async (userData) => {
    try {
      const response = await registerRequest(userData);
      setToken(response.token);
      localStorage.setItem('authToken', response.token);
      queryClient.setQueryData(['user'], response.user);
      return response;
    } catch (error) {
      throw error;
    }
  };

  const googleAuth = async (googleToken) => {
    try {
      const response = await googleAuthRequest(googleToken);
      setToken(response.token);
      localStorage.setItem('authToken', response.token);
      queryClient.setQueryData(['user'], response.user);
      return response;
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    setToken(null);
    localStorage.removeItem('authToken');
    queryClient.setQueryData(['user'], null);
    queryClient.clear();
  };

  useEffect(() => {
    if (token && !user) {
      queryClient.prefetchQuery({
        queryKey: ['user'],
        queryFn: fetchUserInfo,
      });
    }
  }, [token, user, queryClient]);

  const value = {
    user,
    token,
    isLoading,
    isAuthenticated: !!token && !!user,
    login,
    register,
    googleAuth,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

