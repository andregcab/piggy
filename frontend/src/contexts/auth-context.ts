import { createContext } from 'react';

export type User = {
  id: string;
  username: string;
  monthlyIncome: number | null;
  canManageInvites?: boolean;
};

export type AuthContextValue = {
  user: User | null;
  loginWithPasskey: () => Promise<void>;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (
    username: string,
    password: string,
    passwordConfirm: string,
    inviteCode?: string,
  ) => Promise<void>;
  logout: () => void;
  updateUser: (user: User) => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
