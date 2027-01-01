import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../hooks/useApi";

const TOKEN_KEY = "nexusflow.token";
const USER_KEY  = "nexusflow.user";

// Provide a real default so Context.Provider never receives an undefined value
// and so useAuth() works even if called outside the provider (returns safe defaults).
const DEFAULT_CTX = {
  token: "",
  user: null,
  loading: false,
  isAuthenticated: false,
  login: async () => {},
  register: async () => {},
  logout: () => {},
};

const AuthContext = createContext(DEFAULT_CTX);

function readStoredUser() {
  try {
    const parsed = JSON.parse(localStorage.getItem(USER_KEY));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken]     = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser]       = useState(() => readStoredUser());
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken("");
    setUser(null);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const response = await apiRequest("/api/auth/login", {
        method: "POST",
        body: { email, password },
      });
      persistSession(response.data.token, response.data.user);
      return response.data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (name, email, password) => {
      const response = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { name, email, password },
      });
      persistSession(response.data.token, response.data.user);
      return response.data.user;
    },
    [persistSession]
  );

  // Validate stored token once on mount; log out if it's stale.
  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    apiRequest("/api/auth/me")
      .then((response) => {
        if (cancelled) return;
        localStorage.setItem(USER_KEY, JSON.stringify(response.data.user));
        setUser(response.data.user);
      })
      .catch(() => {
        if (!cancelled) logout();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [logout]);

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      login,
      register,
      logout,
      isAuthenticated: Boolean(token && user),
    }),
    [token, user, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
