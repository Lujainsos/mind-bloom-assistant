import { useState, useEffect, createContext, useContext, ReactNode, useRef } from "react";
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
  const sessionRef = useRef<Session | null>(null);
  const gotInitialSession = useRef(false);

  useEffect(() => {
    // Set up listener FIRST (Supabase recommended order)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, newSession) => {
        console.log("[Auth]", event, !!newSession);

        if (event === "SIGNED_OUT") {
          sessionRef.current = null;
          setSession(null);
          setUser(null);
          return;
        }

        // For INITIAL_SESSION, let getSession handle it to avoid race
        if (event === "INITIAL_SESSION") {
          return;
        }

        // Don't clear a valid session on failed token refresh
        if (!newSession && sessionRef.current) {
          return;
        }

        if (newSession) {
          sessionRef.current = newSession;
          setSession(newSession);
          setUser(newSession.user);
          if (!gotInitialSession.current) {
            gotInitialSession.current = true;
            setIsReady(true);
          }
        }
      }
    );

    // Then get existing session
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (s) {
        sessionRef.current = s;
        setSession(s);
        setUser(s.user);
      }
      gotInitialSession.current = true;
      setIsReady(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, isReady, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
