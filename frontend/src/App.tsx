import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DocumentTitle } from "@/components/DocumentTitle";
import { ScrollRestoration } from "@/components/ScrollRestoration";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { UserPreferencesProvider } from "@/contexts/UserPreferencesContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Layout } from "@/components/Layout";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Login } from "@/pages/Login";
import { RequestInvite } from "@/pages/RequestInvite";
import { Register } from "@/pages/Register";
import { Dashboard } from "@/pages/Dashboard";
import { Accounts } from "@/pages/Accounts";
import { Categories } from "@/pages/Categories";
import { Transactions } from "@/pages/Transactions";
import { Import } from "@/pages/Import";
import { Settings } from "@/pages/Settings";

const Reconcile = lazy(() => import("@/pages/Reconcile").then(module => ({ default: module.Reconcile })));
const BankSandbox = lazy(() => import("@/pages/BankSandbox").then(module => ({ default: module.BankSandbox })));
const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster richColors position="bottom-center" />
      <ThemeProvider>
        <TooltipProvider delayDuration={300}>
        <BrowserRouter>
          <ScrollRestoration />
          <AuthProvider>
            <DocumentTitle />
            <UserPreferencesProvider>
            <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/request-invite" element={<RequestInvite />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="reconcile" element={<Suspense fallback={<p>Loading card activity…</p>}><Reconcile /></Suspense>} />
              <Route path="accounts" element={<Accounts />} />
              <Route path="transactions" element={<Transactions />} />
              <Route path="import" element={<Import />} />
              <Route path="categories" element={<Categories />} />
              <Route path="import/bank" element={<Suspense fallback={<p>Loading bank sync…</p>}><BankSandbox /></Suspense>} />
              <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </UserPreferencesProvider>
          </AuthProvider>
        </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
