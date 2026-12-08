import { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, AUTH_TOKEN_KEY } from "../services/apiClient.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/auth/session")
      .then((res) => {
        if (res.data.user?.role === "CUSTOMER") {
          setUser(res.data.user);
        } else {
          setUser(null);
        }
      })
      .catch(() => setUser(null))
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    function handleExpiredSession() {
      setUser(null);
      const from = `${location.pathname}${location.search}${location.hash}`;
      navigate("/login", { replace: true, state: { from } });
    }

    window.addEventListener("velora:session-expired", handleExpiredSession);
    return () => window.removeEventListener("velora:session-expired", handleExpiredSession);
  }, [location.hash, location.pathname, location.search, navigate]);

  async function login(email, password) {
    const res = await api.post("/auth/login", { email, password });
    localStorage.setItem(AUTH_TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  async function sendRegisterCode(email) {
    return api.post("/auth/register/send-code", { email });
  }

  async function register(payload) {
    const res = await api.post("/auth/register", payload);
    localStorage.setItem(AUTH_TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  async function forgotPassword(email) {
    return api.post("/auth/forgot-password", { email });
  }

  async function resetPassword(payload) {
    return api.post("/auth/reset-password", payload);
  }

  async function logout() {
    try {
      await api.post("/auth/logout", {});
    } finally {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setUser(null);
    }
  }

  function updateUserName(name) {
    setUser((current) => (current ? { ...current, name } : current));
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        sendRegisterCode,
        register,
        forgotPassword,
        resetPassword,
        logout,
        updateUserName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
