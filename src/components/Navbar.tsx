import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart, LogOut, Mail, Crown, LifeBuoy, Shield } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useRole } from "@/hooks/useRole";
import { supabase } from "@/integrations/supabase/client";
import UserAvatar from "@/components/UserAvatar";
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
      <div className="container mx-auto flex items-center justify-between h-16 px-4">
        <Link to={user ? "/home" : "/"} className="flex items-center gap-2">
          <Heart className="h-6 w-6 text-primary fill-primary" />
          <span className="font-display font-bold text-xl text-foreground">MindEase</span>
        </Link>
        <div className="hidden md:flex items-center gap-6">
          <Link to="/pricing" className="text-muted-foreground hover:text-foreground transition-colors font-medium text-sm">
            Pricing
          </Link>
          <Link to="/how-it-works" className="text-muted-foreground hover:text-foreground transition-colors font-medium text-sm">
            How It Works
          </Link>
          <Link to="/crisis" className="text-muted-foreground hover:text-destructive transition-colors font-medium text-sm flex items-center gap-1">
            <LifeBuoy className="h-3.5 w-3.5" /> Crisis Help
          </Link>
          {isAdmin && (
            <Link to="/admin" className="text-primary hover:text-primary/80 transition-colors font-medium text-sm flex items-center gap-1">
              <Shield className="h-3.5 w-3.5" /> Admin
            </Link>
          )}
        </div>
        {user ? (
          <div className="flex items-center gap-3">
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
                    {isPremium ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
                        <Crown className="h-3.5 w-3.5" /> Premium Plan
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Free Plan</span>
                    )}
                  </div>
                </div>
              </HoverCardContent>
            </HoverCard>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="font-medium gap-1">
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button variant="ghost" size="sm" className="font-medium">Log in</Button>
            </Link>
            <Link to="/login?signup=true">
              <Button size="sm" className="font-medium">Get Started</Button>
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
