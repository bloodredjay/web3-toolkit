import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  GitCompare,
  FileSearch,
  Merge,
  Database,
  Copy,
  History,
  Shield,
  Wallet,
  LogOut,
} from "lucide-react";

const navItems = [
  { href: "/", label: "Compare", icon: GitCompare },
  { href: "/extract", label: "Extract", icon: FileSearch },
  { href: "/merge", label: "Merge", icon: Merge },
  { href: "/collections", label: "Collections", icon: Database },
  { href: "/duplicate-checker", label: "Duplicates", icon: Copy },
  { href: "/history", label: "History", icon: History },
  { href: "/screener", label: "Screener", icon: Shield },
  { href: "/safe-wallets", label: "Safe Wallets", icon: Wallet },
];

export default function MainNav() {
  const [location] = useLocation();
  const { user, logout, isLoggingOut } = useAuth();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center">
        <div className="mr-4 flex">
          <Link href="/" className="mr-6 flex items-center space-x-2">
            <span className="font-bold">Web3 Toolkit</span>
          </Link>
        </div>
        <nav className="flex items-center gap-1 text-sm flex-1 overflow-x-auto">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}>
              <Button
                variant={location === href ? "secondary" : "ghost"}
                size="sm"
                className={cn("gap-1.5", location === href && "bg-muted")}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </Button>
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {user && (
            <>
              <span className="text-sm text-muted-foreground hidden md:inline">
                {user.firstName || user.email}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => logout()}
                disabled={isLoggingOut}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
