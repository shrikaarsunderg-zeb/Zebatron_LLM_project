import React, { createContext, useContext, useEffect, useState } from 'react';

export interface LocalUser {
  id: string;
  name: string;
  email: string;
  initial: string;
}

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: LocalUser | null;
  login: (email: string, password: string) => { ok: boolean; error?: string };
  signup: (name: string, email: string, password: string) => { ok: boolean; error?: string };
  continueAsGuest: () => void;
  logout: () => void;
}

const SESSION_KEY = 'zebatron_session_v1';
const ACCOUNTS_KEY = 'zebatron_accounts_v1';

const AuthContext = createContext<AuthContextValue | null>(null);

function toUser(name: string, email: string, id: string): LocalUser {
  const cleanName = name.trim() || email.split('@')[0] || 'User';
  return {
    id,
    name: cleanName,
    email: email.trim().toLowerCase(),
    initial: cleanName.charAt(0).toUpperCase(),
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<LocalUser | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as LocalUser) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [user]);

  const getAccounts = (): StoredAccount[] => {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      return raw ? (JSON.parse(raw) as StoredAccount[]) : [];
    } catch {
      return [];
    }
  };

  const signup = (name: string, email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanName || !cleanEmail || password.length < 4) {
      return { ok: false, error: 'Enter your name, a valid email, and a password (4+ chars).' };
    }
    const accounts = getAccounts();
    if (accounts.some((a) => a.email === cleanEmail)) {
      return { ok: false, error: 'An account with this email already exists. Please sign in.' };
    }
    const newAcc: StoredAccount = {
      id: `usr_${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      password,
    };
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, newAcc]));
    setUser(toUser(newAcc.name, newAcc.email, newAcc.id));
    return { ok: true };
  };

  const login = (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Email and password are required.' };
    }
    const accounts = getAccounts();
    const found = accounts.find((a) => a.email === cleanEmail);
    if (!found) {
      return { ok: false, error: 'No local account found for that email. Create an account first.' };
    }
    if (found.password !== password) {
      return { ok: false, error: 'Incorrect password.' };
    }
    setUser(toUser(found.name, found.email, found.id));
    return { ok: true };
  };

  const continueAsGuest = () => {
    setUser(toUser('Developer', 'dev@zebatron.local', 'usr_guest'));
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, continueAsGuest, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
