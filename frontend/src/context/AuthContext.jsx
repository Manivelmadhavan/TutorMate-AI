import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  useEffect(() => {
    if (!tokenStore.get()) return;
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => tokenStore.clear()).finally(() => setLoading(false));
  }, []);

  // The server decides the role. The client only sends who you are and your password.
  const login = useCallback(async (identifier, password, remember) => {
    const { data } = await api.post('/auth/login', { identifier, password, remember });
    tokenStore.set(data.token, remember);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const clearMustChange = useCallback(() => setUser((u) => (u ? { ...u, mustChangePassword: false } : u)), []);

  return <AuthContext.Provider value={{ user, loading, login, logout, clearMustChange }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
export const homeFor = (user) => (user.role === 'TEACHER' ? '/teacher' : '/student');
