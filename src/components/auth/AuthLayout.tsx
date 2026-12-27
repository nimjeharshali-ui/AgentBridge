import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppRoute } from '../../types/agentBridge';
import { AgentBridgeLogo } from '../Sidebar';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  onNavigateRoute: (route: AppRoute) => void;
}

export function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.27v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.6H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.4l4.01-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4.01 3.11c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  onNavigateRoute,
}: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[#F4F7F1] text-[#172B22] flex flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <button
          type="button"
          onClick={() => onNavigateRoute('landing')}
          className="flex items-center gap-2.5 rounded-lg transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <AgentBridgeLogo />
          <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#172B22]">
            AgentBridge
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateRoute('home')}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#496054] transition-colors hover:text-[#172B22]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
          Explore workspace
        </button>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-8 sm:py-12">
        <div className="w-full max-w-[460px] space-y-6">
          <div className="text-center space-y-2">
            <h1 className="font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.025em] text-[#172B22]">
              {title}
            </h1>
            <p className="text-[14.5px] leading-[1.6] text-[#496054]">{subtitle}</p>
          </div>

          <div className="calm-card rounded-2xl p-6 sm:p-8">{children}</div>

          {footer && <div className="text-center text-[13.5px] text-[#496054]">{footer}</div>}

          <p className="text-center text-[12px] leading-relaxed text-[#687D72]">
            Preview mode · Accounts require an authentication backend. No passwords are stored in your browser.
          </p>
        </div>
      </main>
    </div>
  );
}
