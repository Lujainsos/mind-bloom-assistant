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

  useEffect(() => {
    // Prevent double-init from HMR / StrictMode
    if (initRef.current) return;
    initRef.current = true;
    mountedRef.current = true;

    // 1. Get the current session first — this is the source of truth
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mountedRef.current) return;
      setSession(s);
      setUser(s?.user ?? null);
      setIsReady(true);
    });

    // 2. Listen for future changes only (skip INITIAL_SESSION)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        if (!mountedRef.current) return;

        // Skip initial — getSession handles it
        if (event === "INITIAL_SESSION") return;

        // Skip token refreshes entirely — they don't change the user
        // and the cascade of TOKEN_REFRESHED events is what kills the session
        if (event === "TOKEN_REFRESHED") return;

        // Handle real auth changes: SIGNED_IN, SIGNED_OUT, PASSWORD_RECOVERY, USER_UPDATED
        setSession(newSession);
        setUser(newSession?.user ?? null);
        setIsReady(true);
      }
    );

    return () => {
      mountedRef.current = false;
      subscription.unsubscribe();
    };
  }, []);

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
