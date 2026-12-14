import React, { createContext, useState, useContext, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');

      if (storedToken && storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);
          await authAPI.validate();
          setToken(storedToken);
          setUser(parsedUser);
        } catch (error) {
          console.warn('Stored session is invalid or expired, clearing auth state');
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (username, password) => {
    try {
      const response = await authAPI.login(username, password);
      
      const userData = {
        userId: response.userId,
        username: response.username,
        email: response.email,
        role: response.role,
      };

      setToken(response.token);
      setUser(userData);

      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(userData));

      return { success: true, data: response };
    } catch (error) {
      console.error('Login error:', error);
      const serverError = error.response?.data;
      return {
        success: false,
        error: serverError?.message
          || (error.code === 'ERR_NETWORK' ? 'Cannot reach the server. Please try again.' : null)
          || 'Login failed. Please try again.',
      };
    }
  };

  const register = async (username, email, password) => {
    try {
      const response = await authAPI.register(username, email, password);
      
      const userData = {
        userId: response.userId,
        username: response.username,
        email: response.email,
        role: response.role,
      };

      setToken(response.token);
      setUser(userData);

      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(userData));

      return { success: true, data: response };
    } catch (error) {
      console.error('Registration error:', error);
      const serverError = error.response?.data;
      return {
        success: false,
        error: serverError?.message
          || serverError?.errors
          || (error.code === 'ERR_NETWORK' ? 'Cannot reach the server. Please try again.' : null)
          || 'Registration failed. Please try again.',
      };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  const value = {
    user,
    token,
    loading,
    login,
    register,
    logout,
    isAuthenticated: !!token,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
