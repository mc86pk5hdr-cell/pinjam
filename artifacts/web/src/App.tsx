import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { ListingsProvider } from "@/context/ListingsContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { AdminRoute } from "@/components/AdminRoute";
import NotFound from "@/pages/not-found";

import ExplorePage from "@/pages/explore";
import ListingDetailPage from "@/pages/listing-detail";
import LoginPage from "@/pages/auth/login";
import AuthCallbackPage from "@/pages/auth/callback";
import CompleteProfilePage from "@/pages/auth/complete-profile";
import SavedPage from "@/pages/saved";
import RentalsPage from "@/pages/rentals";
import MessagesPage from "@/pages/messages";
import ProfilePage from "@/pages/profile";
import AddListingPage from "@/pages/add-listing";
import EditListingPage from "@/pages/edit-listing";
import AdminListingsPage from "@/pages/admin-listings";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={ExplorePage} />
      <Route path="/listing/:id" component={ListingDetailPage} />
      <Route path="/auth/login" component={LoginPage} />
      <Route path="/auth/callback" component={AuthCallbackPage} />
      <Route path="/auth/complete-profile" component={CompleteProfilePage} />
      <Route path="/saved">
        <ProtectedRoute><SavedPage /></ProtectedRoute>
      </Route>
      <Route path="/rentals">
        <ProtectedRoute><RentalsPage /></ProtectedRoute>
      </Route>
      <Route path="/messages">
        <ProtectedRoute><MessagesPage /></ProtectedRoute>
      </Route>
      <Route path="/profile">
        <ProtectedRoute><ProfilePage /></ProtectedRoute>
      </Route>
      <Route path="/add-listing">
        <ProtectedRoute><AddListingPage /></ProtectedRoute>
      </Route>
      <Route path="/listing/:id/edit">
        <ProtectedRoute><EditListingPage /></ProtectedRoute>
      </Route>
      <Route path="/admin/listings">
        <AdminRoute><AdminListingsPage /></AdminRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <ListingsProvider>
              <Router />
            </ListingsProvider>
          </WouterRouter>
        </AuthProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
