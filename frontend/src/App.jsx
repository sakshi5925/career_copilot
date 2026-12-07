import { BrowserRouter } from "react-router-dom";
import AppRouter from "./routes/AppRouter";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { useEffect } from "react";
import { useAuth } from "./features/auth/authHooks";

export default function App() {

  const { token, fetchCurrentUser } = useAuth();

  useEffect(() => {
    if (token) {
      fetchCurrentUser().catch(() => { });
    }
  }, [token]);

  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppRouter />
        <Toaster position="top-right" richColors />
      </BrowserRouter>
    </ThemeProvider>
  );
}


