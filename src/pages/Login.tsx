import { useState, useEffect } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Heart, Mail, Lock, User, Eye, EyeOff, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import mascotImg from "@/assets/mascot.jpg";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";

const Login = () => {
  const [searchParams] = useSearchParams();
  const [isSignup, setIsSignup] = useState(searchParams.get("signup") === "true");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string }>({});
  const navigate = useNavigate();
  const { user, isReady } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogle = async () => {
    setGoogleLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: `${window.location.origin}/home`,
      });
      if (result.error) {
        toast({ title: "Google sign-in failed", description: result.error.message || "Try again", variant: "destructive" });
        setGoogleLoading(false);
        return;
      }
      if (result.redirected) return; // browser redirecting
      navigate("/home", { replace: true });
    } catch (err: any) {
      toast({ title: "Google sign-in failed", description: err?.message || "Try again", variant: "destructive" });
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    if (isReady && user) {
      navigate("/home", { replace: true });
    }
  }, [isReady, user, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  const handleResendConfirmation = async (targetEmail?: string) => {
    const addr = (targetEmail || pendingEmail || email).trim();
    if (!addr) {
      toast({ title: "Enter your email", description: "Type the email you signed up with.", variant: "destructive" });
      return;
    }
    if (resendCooldown > 0) return;
    setResendLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: addr,
        options: { emailRedirectTo: `${window.location.origin}/home` },
      });
      if (error) throw error;
      toast({
        title: "Confirmation email sent",
        description: `We sent a new verification link to ${addr}. Check your inbox and spam folder.`,
      });
      setPendingEmail(addr);
      setResendCooldown(45);
    } catch (err: any) {
      const msg = err?.message || "";
      if (/already.*confirmed/i.test(msg)) {
        toast({ title: "Already verified", description: "This email is already confirmed. Try logging in." });
      } else if (/rate|too many/i.test(msg)) {
        toast({ title: "Please wait", description: "Too many requests. Try again in a minute.", variant: "destructive" });
        setResendCooldown(60);
      } else {
        toast({ title: "Couldn't resend", description: msg || "Something went wrong", variant: "destructive" });
      }
    } finally {
      setResendLoading(false);
    }
  };

  const validate = () => {
    const newErrors: typeof errors = {};
    if (!email.trim()) newErrors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = "Invalid email address";
    if (!password) newErrors.password = "Password is required";
    else if (password.length < 6) newErrors.password = "Password must be at least 6 characters";
    if (isSignup && !name.trim()) newErrors.name = "Name is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);

    try {
      if (isSignup) {
        const { data: signUpData, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: `${window.location.origin}/home`,
          },
        });
        if (error) throw error;
        // Supabase returns an empty identities array when the email is already registered
        if (signUpData?.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
          toast({
            title: "Account already exists",
            description: "This email is already registered. Please sign in instead.",
          });
          setIsSignup(false);
          setPassword("");
          return;
        }
        setPendingEmail(email.trim());
        toast({
          title: "Account created!",
          description: "Check your inbox (and spam folder) for the verification link.",
        });
        setIsSignup(false);
        setResendCooldown(30);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          if (/confirm|verify/i.test(error.message)) {
            setPendingEmail(email.trim());
          }
          throw error;
        }

        if (data.session) {
          navigate("/home", { replace: true });
        }
      }
    } catch (error: any) {
      const raw = error?.message || "";
      if (/already.*registered|user.*exists/i.test(raw)) {
        toast({
          title: "Account already exists",
          description: "This email is already registered. Please sign in instead.",
        });
        setIsSignup(false);
        setPassword("");
      } else {
        toast({ title: "Error", description: raw || "Something went wrong", variant: "destructive" });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-hero flex items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <Heart className="h-7 w-7 text-primary fill-primary" />
            <span className="font-display font-bold text-2xl text-foreground">MindEase</span>
          </Link>
          <motion.img
            src={mascotImg}
            alt="MindEase mascot"
            className="w-20 h-20 rounded-full object-cover shadow-card mx-auto mb-4"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />
          <h1 className="font-display font-bold text-2xl text-foreground">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isSignup ? "Start your mental wellness journey" : "Continue your journey"}
          </p>
        </div>

        <div className="bg-card rounded-2xl shadow-elevated border p-8">
          <Button
            type="button"
            variant="outline"
            className="w-full font-medium gap-2 mb-4"
            onClick={handleGoogle}
            disabled={googleLoading || loading}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.07 5.07 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
              <path fill="#FBBC05" d="M5.84 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.11V7.05H2.18A11 11 0 0 0 1 12c0 1.78.43 3.46 1.18 4.95l3.66-2.84Z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"/>
            </svg>
            {googleLoading ? "Redirecting..." : t("auth.continueWithGoogle")}
          </Button>
          <div className="flex items-center gap-3 mb-4">
            <span className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground uppercase tracking-wider">{t("auth.or")}</span>
            <span className="flex-1 h-px bg-border" />
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignup && (
              <div className="space-y-2">
                <Label htmlFor="name" className="font-medium text-sm">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => { setName(e.target.value); setErrors(p => ({ ...p, name: undefined })); }}
                    className="pl-10"
                    disabled={loading}
                  />
                </div>
                {errors.name && (
                  <p className="text-destructive text-xs flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> {errors.name}
                  </p>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email" className="font-medium text-sm">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setErrors(p => ({ ...p, email: undefined })); }}
                  className="pl-10"
                  disabled={loading}
                />
              </div>
              {errors.email && (
                <p className="text-destructive text-xs flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.email}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="font-medium text-sm">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErrors(p => ({ ...p, password: undefined })); }}
                  className="pl-10 pr-10"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-destructive text-xs flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.password}
                </p>
              )}
            </div>
            <Button type="submit" className="w-full font-display font-bold shadow-soft" disabled={loading}>
              {loading ? "Please wait..." : isSignup ? "Create Account" : "Log In"}
            </Button>
          </form>

          {!isSignup && (
            <div className="mt-4 text-center">
              <button
                onClick={async () => {
                  if (!email.trim()) {
                    setErrors({ email: "Enter your email first to reset password" });
                    return;
                  }
                  setLoading(true);
                  try {
                    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                      redirectTo: `${window.location.origin}/reset-password`,
                    });
                    if (error) throw error;
                    toast({ title: "Check your email", description: "We sent a password reset link to your email." });
                  } catch (err: any) {
                    toast({ title: "Error", description: err?.message || "Could not send reset email", variant: "destructive" });
                  } finally {
                    setLoading(false);
                  }
                }}
                className="text-sm text-primary hover:underline"
                disabled={loading}
              >
                Forgot your password?
              </button>
            </div>
          )}

          {!isSignup && (
            <div className="mt-3 p-3 rounded-lg bg-muted/40 border text-center">
              <p className="text-xs text-muted-foreground mb-2">
                Didn't get the confirmation email?
              </p>
              <button
                type="button"
                onClick={() => handleResendConfirmation()}
                disabled={resendLoading || resendCooldown > 0}
                className="text-sm text-primary hover:underline disabled:opacity-50 disabled:no-underline"
              >
                {resendLoading
                  ? "Sending..."
                  : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : pendingEmail
                  ? `Resend to ${pendingEmail}`
                  : "Resend confirmation email"}
              </button>
            </div>
          )}

          <div className="mt-4 text-center">
            <button
              onClick={() => { setIsSignup(!isSignup); setErrors({}); }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
              disabled={loading}
            >
              {isSignup ? "Already have an account? Log in" : "Don't have an account? Sign up"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
