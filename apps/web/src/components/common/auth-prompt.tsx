'use client';

import { usePathname } from 'next/navigation';
import { createContext, use, useState, type ReactNode } from 'react';

export type AuthMode = 'login' | 'signup';

interface Prompt {
  mode: AuthMode;
  /** Vì sao phải đăng nhập, như "Log in to save homes." Trống thì hiện lời giới thiệu chung. */
  reason?: string;
}

interface AuthPrompt {
  prompt: Prompt | null;
  setPrompt: (prompt: Prompt | null) => void;
}

const AuthPromptContext = createContext<AuthPrompt>({ prompt: null, setPrompt: () => {} });

/** Mở hộp đăng nhập từ bất kỳ tính năng nào. Hộp nằm ở `features/auth/components/auth-dialog.tsx`. */
export const useAuthPrompt = () => use(AuthPromptContext);

export function AuthPromptProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<{ prompt: Prompt; pathname: string } | null>(null);
  // Sang trang khác thì hộp tự đóng.
  const prompt = state?.pathname === pathname ? state.prompt : null;
  const setPrompt = (next: Prompt | null) => setState(next && { prompt: next, pathname });
  return <AuthPromptContext value={{ prompt, setPrompt }}>{children}</AuthPromptContext>;
}
