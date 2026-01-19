import { Switch, Route } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { useAuth } from "@/hooks/useAuth";

// Pages
import AuthPage from "@/pages/auth";
import ComparePage from "@/pages/compare";
import ExtractPage from "@/pages/extract";
import MergePage from "@/pages/merge";
import CollectionsPage from "@/pages/collections";
import DuplicateCheckerPage from "@/pages/duplicate-checker";
import HistoryPage from "@/pages/history";
import ScreenerPage from "@/pages/screener";
import SafeWalletsPage from "@/pages/safe-wallets";
import NotFoundPage from "@/pages/not-found";

// Components
import MainNav from "@/components/main-nav";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return <>{children}</>;
}

function AppContent() {
  return (
    <div className="min-h-screen bg-background">
      <MainNav />
      <main>
        <Switch>
          <Route path="/" component={ComparePage} />
          <Route path="/extract" component={ExtractPage} />
          <Route path="/merge" component={MergePage} />
          <Route path="/collections" component={CollectionsPage} />
          <Route path="/duplicate-checker" component={DuplicateCheckerPage} />
          <Route path="/history" component={HistoryPage} />
          <Route path="/screener" component={ScreenerPage} />
          <Route path="/safe-wallets" component={SafeWalletsPage} />
          <Route component={NotFoundPage} />
        </Switch>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ProtectedRoute>
        <AppContent />
      </ProtectedRoute>
      <Toaster />
    </>
  );
}
