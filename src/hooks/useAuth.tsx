import { useState, useEffect, createContext, useContext, ReactNode, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

type AuthContextType = {
  user: User | null;
  session: Session | null;
  isReady: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  isReady: false,
  signOut: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(false);
  const mountedRef = useRef(true);
  const initRef = useRef(false);
  const sessionRef = useRef<Session | null>(null);

  const syncAuthState = useCallback((nextSession: Session | null) => {
    sessionRef.current = nextSession;
    setSession(nextSession);
    setUser(nextSession?.user ?? null);
  }, []);

  useEffect(() => {
    // Prevent double-init from HMR / StrictMode
    if (initRef.current) return;
    initRef.current = true;
    mountedRef.current = true;

    // 1. Subscribe first so a successful login can't be missed and then overwritten
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (!mountedRef.current) return;

        if (event === "TOKEN_REFRESHED") {
          if (newSession) {
            sessionRef.current = newSession;
          }
          return;
        }

        if (event === "INITIAL_SESSION") {
          if (newSession) {
            syncAuthState(newSession);
            setIsReady(true);
          }
          return;
        }

        if (event === "SIGNED_OUT") {
          syncAuthState(null);
          setIsReady(true);
          return;
        }

        if (!newSession && sessionRef.current) {
          return;
        }

        syncAuthState(newSession);
        setIsReady(true);
      }
    );

    // 2. Hydrate from storage without letting an older null snapshot clobber a fresh login
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mountedRef.current) return;

      if (s || !sessionRef.current) {
        syncAuthState(s);
      }

      setIsReady(true);
    });

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [syncAuthState]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{ user, session, isReady, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
