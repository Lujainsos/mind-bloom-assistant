import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart } from "lucide-react";

const Navbar = () => {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass-card border-b">
      <div className="container mx-auto flex items-center justify-between h-16 px-4">
        <Link to="/" className="flex items-center gap-2">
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
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login">
            <Button variant="ghost" size="sm" className="font-medium">Log in</Button>
          </Link>
          <Link to="/login?signup=true">
            <Button size="sm" className="font-medium">Get Started</Button>
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
