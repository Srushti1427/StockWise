import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import i18n, {
  getStoredLanguage,
  persistLanguageLocally,
  VALID_LANGUAGE_CODES,
} from '../i18n';
import {
  fetchCurrentUser,
  loginAdmin,
  loginUser,
  logoutUser,
  registerUser,
  updateCurrentUser,
} from '../services/authService';

export const AuthContext = createContext(null);

function applyUserLanguage(targetUser) {
  if (!targetUser) {
    const guestLang = getStoredLanguage(null);
    i18n.changeLanguage(guestLang);
    persistLanguageLocally(guestLang, null);
    return;
  }

  const preferred = VALID_LANGUAGE_CODES.includes(targetUser.preferredLanguage)
    ? targetUser.preferredLanguage
    : getStoredLanguage(targetUser._id);

  i18n.changeLanguage(preferred);
  persistLanguageLocally(preferred, targetUser._id);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetchCurrentUser();
      const loadedUser = response.data?.user || null;
      setUser(loadedUser);
      applyUserLanguage(loadedUser);
    } catch {
      setUser(null);
      applyUserLanguage(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (credentials) => {
    const response = await loginUser(credentials);
    const loggedInUser = response.data?.user || null;
    setUser(loggedInUser);
    applyUserLanguage(loggedInUser);
    return loggedInUser;
  }, []);

  const adminLogin = useCallback(async (credentials) => {
    const response = await loginAdmin(credentials);
    const loggedInUser = response.data?.user || null;
    setUser(loggedInUser);
    applyUserLanguage(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const currentGuestLang = VALID_LANGUAGE_CODES.includes(i18n.language)
      ? i18n.language
      : 'en';
    const response = await registerUser({
      ...payload,
      preferredLanguage: payload.preferredLanguage || currentGuestLang,
    });
    const registeredUser = response.data?.user || null;
    setUser(registeredUser);
    applyUserLanguage(registeredUser);
    return registeredUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      applyUserLanguage(null);
    }
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const response = await updateCurrentUser(payload);
    const updatedUser = response.data?.user || null;
    setUser(updatedUser);
    if (updatedUser?.preferredLanguage) {
      applyUserLanguage(updatedUser);
    }
    return updatedUser;
  }, []);

  const changeLanguage = useCallback(
    async (lang) => {
      if (!VALID_LANGUAGE_CODES.includes(lang)) return { synced: false };

      await i18n.changeLanguage(lang);
      persistLanguageLocally(lang, user?._id || null);

      if (!user) {
        return { synced: true };
      }

      try {
        const response = await updateCurrentUser({ preferredLanguage: lang });
        const updatedUser = response.data?.user || null;
        if (updatedUser) {
          setUser(updatedUser);
        }
        return { synced: true };
      } catch {
        return { synced: false };
      }
    },
    [user]
  );

  const hasRole = useCallback(
    (allowedRoles) => {
      if (!user) return false;
      if (!allowedRoles || allowedRoles.length === 0) return true;
      return allowedRoles.includes(user.role);
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      adminLogin,
      register,
      logout,
      refreshUser,
      updateProfile,
      changeLanguage,
      hasRole,
    }),
    [
      user,
      loading,
      login,
      adminLogin,
      register,
      logout,
      refreshUser,
      updateProfile,
      changeLanguage,
      hasRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
