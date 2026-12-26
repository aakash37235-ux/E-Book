import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api";

const CART_KEY = "medhira_react_cart_v1";
const StoreContext = createContext(null);

function readCart() {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [cartIds, setCartIds] = useState(readCart);
  const [libraryIds, setLibraryIds] = useState([]);
  const [toastMsg, setToastMsg] = useState("");
  const [installPrompt, setInstallPrompt] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    window.clearTimeout(window.__medhiraToastTimer);
    window.__medhiraToastTimer = window.setTimeout(() => setToastMsg(""), 2700);
  }, []);

  const refreshLibrary = useCallback(async (activeUser) => {
    if (!activeUser) {
      setLibraryIds([]);
      return;
    }
    try {
      const data = await apiRequest("/api/library");
      setLibraryIds((data.entries || []).map((e) => e.book.id));
    } catch {
      setLibraryIds([]);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest("/api/auth/me");
      const nextUser = data.user || null;
      setUser(nextUser);
      await refreshLibrary(nextUser);
    } catch {
      setUser(null);
      setLibraryIds([]);
    } finally {
      setAuthLoaded(true);
    }
  }, [refreshLibrary]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cartIds));
    } catch {
      // Ignore blocked storage in strict private mode
    }
  }, [cartIds]);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      showToast("Medhira app installed.");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [showToast]);

  const addToCart = useCallback(
    (bookId) => {
      setCartIds((prev) => {
        if (prev.includes(bookId)) return prev;
        return [...prev, bookId];
      });
      showToast("Added to your cart.");
    },
    [showToast]
  );

  const removeFromCart = useCallback((bookId) => {
    setCartIds((prev) => prev.filter((id) => id !== bookId));
  }, []);

  const clearCart = useCallback(() => {
    setCartIds([]);
  }, []);

  const triggerInstall = useCallback(async () => {
    if (!installPrompt) return;
    const evt = installPrompt;
    setInstallPrompt(null);
    evt.prompt();
    try {
      const choice = await evt.userChoice;
      if (choice && choice.outcome === "accepted") {
        showToast("Medhira is installing on your device.");
      }
    } catch {
      // Ignore dismissed prompt errors
    }
  }, [installPrompt, showToast]);

  const value = {
    user,
    setUser,
    authLoaded,
    refreshAuth,
    refreshLibrary,
    cartIds,
    addToCart,
    removeFromCart,
    clearCart,
    libraryIds,
    showToast,
    canInstall: Boolean(installPrompt),
    triggerInstall,
  };

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div
        className={`store-toast${toastMsg ? " is-visible" : ""}`}
        role="status"
        aria-live="polite"
      >
        {toastMsg}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
