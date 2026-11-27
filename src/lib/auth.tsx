import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isConfigured, supabase } from './supabase';

interface AuthState {
  session: Session | null;
  isAdmin: boolean;
  loading: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, isAdmin: false, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, isAdmin: false, loading: isConfigured });

  useEffect(() => {
    if (!isConfigured) return;
    let active = true;

    async function load(session: Session | null) {
      let isAdmin = false;
      if (session) {
        const { data } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
        isAdmin = data?.role === 'admin';
      }
      if (active) setState({ session, isAdmin, loading: false });
    }

    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => { load(session); });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
