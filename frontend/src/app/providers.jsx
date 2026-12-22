import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackendStartupGate } from '@/components/common/BackendStartupGate';

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" closeButton richColors={false} toastOptions={{ classNames: { toast: 'glass !rounded-lg' } }} />;
}

// Router must be provided by the caller (BrowserRouter in main.jsx, MemoryRouter in tests).
export function AppProviders({ queryClient, children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <TooltipProvider delayDuration={200}>
            <BackendStartupGate>
              <AuthProvider>
                <SocketProvider>
                  {children}
                  <ThemedToaster />
                </SocketProvider>
              </AuthProvider>
            </BackendStartupGate>
          </TooltipProvider>
        </ThemeProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
