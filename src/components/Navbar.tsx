import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart, LogOut, Mail, Crown, LifeBuoy, Shield, BookOpen, MapPin, Menu } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useRole } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";
import UserAvatar from "@/components/UserAvatar";
import ThemeToggle from "@/components/ThemeToggle";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

const Navbar = () => {
  const { user } = useAuth();
  const { isPremium, profile } = useProfile();
  const { isAdmin } = useRole();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName =
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "User";

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-card border-b">
      <div className="container mx-auto flex items-center justify-between h-16 px-3 sm:px-4 gap-2 max-w-full">
        <Link to={user ? "/home" : "/"} className="flex items-center gap-2 min-w-0 shrink-0">
          <Heart className="h-6 w-6 text-primary fill-primary" />
          <span className="font-display font-bold text-xl text-foreground">MindEase</span>
        </Link>
        <div className="hidden md:flex items-center gap-6">
          <Link to="/pricing" className="text-muted-foreground hover:text-foreground transition-colors font-medium text-sm">
            {t("nav.pricing")}
          </Link>
          <Link to="/how-it-works" className="text-muted-foreground hover:text-foreground transition-colors font-medium text-sm">
            {t("nav.howItWorks")}
          </Link>
          {user && (
            <Link to="/journal" className="text-muted-foreground hover:text-foreground transition-colors font-medium text-sm flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5" /> {t("nav.journal")}
            </Link>
          )}
          <Link to="/resources" className="text-muted-foreground hover:text-foreground transition-colors font-medium text-sm flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {t("nav.resources")}
          </Link>
          <Link to="/crisis" className="text-muted-foreground hover:text-destructive transition-colors font-medium text-sm flex items-center gap-1">
            <LifeBuoy className="h-3.5 w-3.5" /> {t("nav.crisis")}
          </Link>
          {isAdmin && (
            <Link to="/admin" className="text-primary hover:text-primary/80 transition-colors font-medium text-sm flex items-center gap-1">
              <Shield className="h-3.5 w-3.5" /> {t("nav.admin")}
            </Link>
          )}
        </div>
        {user ? (
          <div className="flex items-center gap-1 sm:gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <nav className="flex flex-col gap-4 mt-8">
                  <Link to="/pricing" onClick={() => setMobileOpen(false)} className="text-foreground font-medium">{t("nav.pricing")}</Link>
                  <Link to="/how-it-works" onClick={() => setMobileOpen(false)} className="text-foreground font-medium">{t("nav.howItWorks")}</Link>
                  <Link to="/journal" onClick={() => setMobileOpen(false)} className="text-foreground font-medium flex items-center gap-2"><BookOpen className="h-4 w-4" /> {t("nav.journal")}</Link>
                  <Link to="/resources" onClick={() => setMobileOpen(false)} className="text-foreground font-medium flex items-center gap-2"><MapPin className="h-4 w-4" /> {t("nav.resources")}</Link>
                  <Link to="/crisis" onClick={() => setMobileOpen(false)} className="text-destructive font-medium flex items-center gap-2"><LifeBuoy className="h-4 w-4" /> {t("nav.crisis")}</Link>
                  {isAdmin && (
                    <Link to="/admin" onClick={() => setMobileOpen(false)} className="text-primary font-medium flex items-center gap-2"><Shield className="h-4 w-4" /> {t("nav.admin")}</Link>
                  )}
                  <Link to="/profile" onClick={() => setMobileOpen(false)} className="text-foreground font-medium flex items-center gap-2"><Mail className="h-4 w-4" /> Profile</Link>
                  <div className="flex items-center gap-2 pt-2 border-t">
                    <LanguageSwitcher />
                    <ThemeToggle />
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { setMobileOpen(false); handleLogout(); }} className="font-medium gap-2 justify-start">
                    <LogOut className="h-4 w-4" /> {t("nav.logout")}
                  </Button>
                </nav>
              </SheetContent>
            </Sheet>
            <div className="hidden md:flex items-center gap-3">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
            <HoverCard openDelay={100} closeDelay={200}>
              <HoverCardTrigger asChild>
                <Link
                  to="/profile"
                  className="flex items-center gap-2 text-sm text-foreground font-medium hover:text-primary transition-colors"
                >
                  <UserAvatar avatarKey={profile?.avatar} className="h-7 w-7" iconClassName="h-4 w-4" />
                  <span className="hidden sm:inline">{displayName}</span>
                </Link>
              </HoverCardTrigger>
              <HoverCardContent className="w-72" align="end">
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Profile Summary
                  </p>
                  <div className="flex items-center gap-3">
                    <UserAvatar avatarKey={profile?.avatar} className="h-10 w-10" iconClassName="h-5 w-5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">{displayName}</p>
                      <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {user.email}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t">
                    {profile?.plan && profile.plan !== "free" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-primary capitalize">
                        <Crown className="h-3.5 w-3.5" /> {profile.plan} Plan
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Free Plan</span>
                    )}
                  </div>
                </div>
              </HoverCardContent>
            </HoverCard>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="hidden md:inline-flex font-medium gap-1">
              <LogOut className="h-4 w-4" /> {t("nav.logout")}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1 sm:gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <nav className="flex flex-col gap-4 mt-8">
                  <Link to="/pricing" onClick={() => setMobileOpen(false)} className="text-foreground font-medium">{t("nav.pricing")}</Link>
                  <Link to="/how-it-works" onClick={() => setMobileOpen(false)} className="text-foreground font-medium">{t("nav.howItWorks")}</Link>
                  <Link to="/resources" onClick={() => setMobileOpen(false)} className="text-foreground font-medium flex items-center gap-2"><MapPin className="h-4 w-4" /> {t("nav.resources")}</Link>
                  <Link to="/crisis" onClick={() => setMobileOpen(false)} className="text-destructive font-medium flex items-center gap-2"><LifeBuoy className="h-4 w-4" /> {t("nav.crisis")}</Link>
                  <div className="flex items-center gap-2 pt-2 border-t">
                    <LanguageSwitcher />
                    <ThemeToggle />
                  </div>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" size="sm" className="w-full font-medium">{t("nav.login")}</Button>
                  </Link>
                </nav>
              </SheetContent>
            </Sheet>
            <div className="hidden md:flex items-center gap-3">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
            <Link to="/login" className="hidden md:inline-flex">
              <Button variant="ghost" size="sm" className="font-medium">{t("nav.login")}</Button>
            </Link>
            <Link to="/login?signup=true">
              <Button size="sm" className="font-medium whitespace-nowrap">{t("nav.signup")}</Button>
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
