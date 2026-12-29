import { createContext, useContext, useEffect, useState } from 'react';
import {
  clearStoredToken,
  fetchCustomerProfile,
  getStoredToken,
  logoutCustomerApi,
  setStoredToken,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    fetchCustomerProfile()
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        clearStoredToken();
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const establishSession = (token, userData) => {
    setStoredToken(token);
    setUser(userData);
  };

  const logout = async () => {
    try {
      await logoutCustomerApi();
    } catch {
      // Clear local session even if token was already expired or revoked
    } finally {
      clearStoredToken();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loading,
        establishSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
