import { createContext } from 'react';

export type User = {
  id: string;
  username: string;
  monthlyIncome: number | null;
  canManageInvites?: boolean;
};

export type AuthContextValue = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (
    username: string,
    password: string,
    passwordConfirm: string,
    inviteCode?: string,
  ) => Promise<void>;
  logout: () => void;
  setAuth: (user: User, token: string) => void;
  /** Swap in a refreshed token for the same user (e.g. after a password change). */
  replaceToken: (token: string) => void;
  updateUser: (user: User) => void;
};

export const AuthContext = createContext<AuthContextValue | null>(
  null,
);
