import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'servicehub_token';
const USER_KEY = 'servicehub_user';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [booting, setBooting] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const persist = useCallback((auth) => {
    localStorage.setItem(TOKEN_KEY, auth.token);
    localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
    setToken(auth.token);
    setUser(auth.user);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) return null;
    try {
      const { data } = await api.get('/auth/me');
      localStorage.setItem(USER_KEY, JSON.stringify(data));
      setUser(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (token) {
      api
        .get('/auth/me')
        .then(({ data }) => {
          if (!active) return;
          localStorage.setItem(USER_KEY, JSON.stringify(data));
          setUser(data);
        })
        .catch(() => {
          /* interceptor handles expired sessions */
        })
        .finally(() => {
          if (active) setBooting(false);
        });
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/auth/login', { email, password });
      persist(data);
      return data.user;
    },
    [persist],
  );

  const registerCustomer = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register/customer', payload);
      persist(data);
      return data.user;
    },
    [persist],
  );

  const registerWorker = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register/worker', payload);
      persist(data);
      return data.user;
    },
    [persist],
  );

  const value = useMemo(
    () => ({
      user,
      token,
      booting,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
      refreshUser,
      registerCustomer,
      registerWorker,
      dashboardPath: (role = user?.role) =>
        role === 'WORKER' ? '/worker' : role === 'ADMIN' ? '/admin' : '/customer',
    }),
    [user, token, booting, login, logout, refreshUser, registerCustomer, registerWorker],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
