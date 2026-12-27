import {
  Activity,
  Compass,
  Home,
  Link2,
  ListChecks,
  LogOut,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, type ComponentType } from 'react';
import type { NavPage, UserProfile } from '../types/agentBridge';
import { UserAvatar } from './UserAvatar';

interface SidebarProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
  connectedCount: number;
  awaitingApprovalCount: number;
  pendingPermissionsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onRequestLogout: () => void;
  user: UserProfile;
}

const NAV_ITEMS: {
  id: NavPage;
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'discover', label: 'Discover Agents', icon: Compass },
  { id: 'connections', label: 'My Connections', icon: Link2 },
  { id: 'tasks', label: 'My Tasks', icon: ListChecks },
  { id: 'trust', label: 'Trust Center', icon: ShieldCheck },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AgentBridgeLogo() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="8" fill="#244D3A" />
      <path
        d="M5.5 19.5C5.5 14.8056 8.30558 11 11.75 11C13.091 11 14 11.6 14 12.6"
        stroke="#F4F7F1"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <path
        d="M22.5 19.5C22.5 14.8056 19.6944 11 16.25 11C14.909 11 14 11.6 14 12.6"
        stroke="#A9BDA6"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
      <circle cx="14" cy="10.2" r="2" fill="#F4F7F1" />
    </svg>
  );
}

export function Sidebar({
  currentPage,
  onNavigate,
  connectedCount,
  awaitingApprovalCount,
  pendingPermissionsCount,
  mobileOpen,
  onCloseMobile,
  onRequestLogout,
  user,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-[#FAFBF9] border-r border-[#E3EAE0]">
      {/* Brand header */}
      <div className="flex h-[72px] shrink-0 items-center justify-between px-6">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-left rounded-lg transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <AgentBridgeLogo />
          <span className="font-display text-[16.5px] font-semibold tracking-[-0.02em] text-[#172B22] whitespace-nowrap">
            AgentBridge
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-lg p-1.5 text-[#496054] hover:bg-[#EFF4ED] hover:text-[#172B22] transition-colors"
        >
          <X className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-4" aria-label="Primary navigation">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              currentPage === item.id ||
              (item.id === 'tasks' && currentPage === 'results');
            const countText =
              item.id === 'connections' && connectedCount > 0
                ? String(connectedCount)
                : item.id === 'tasks' && awaitingApprovalCount > 0
                  ? String(awaitingApprovalCount)
                  : item.id === 'trust' && pendingPermissionsCount > 0
                    ? String(pendingPermissionsCount)
                    : null;

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#E9F0E6] text-[#172B22] font-semibold'
                      : 'text-[#496054] font-medium hover:bg-[#F2F6F0] hover:text-[#172B22]'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#244D3A]"
                    />
                  )}
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive
                          ? 'text-[#244D3A]'
                          : 'text-[#73887D] group-hover:text-[#244D3A]'
                      }`}
                      strokeWidth={isActive ? 1.85 : 1.65}
                    />
                    <span className="truncate text-[14px]">{item.label}</span>
                  </span>
                  {countText && (
                    <span className="shrink-0 text-[12px] font-medium text-[#244D3A] tabular-nums">
                      {countText}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Account options */}
      <div className="shrink-0 border-t border-[#EBF0E8] px-3.5 py-4 space-y-2.5">
        <p className="px-2.5 text-[11.5px] text-[#687D72]">
          Demo preview · Sample data runs locally
        </p>

        <button
          type="button"
          onClick={() => handleSelect('edit-profile')}
          aria-current={currentPage === 'edit-profile' ? 'page' : undefined}
          className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
            currentPage === 'edit-profile' ? 'bg-[#E9F0E6]' : 'hover:bg-[#F2F6F0]'
          }`}
        >
          <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium leading-tight text-[#172B22]">
              {user.name}
            </p>
            <p className="truncate text-[12px] leading-tight text-[#687D72] mt-0.5">
              Edit Profile
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onRequestLogout();
          }}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-[#DCE5D8] bg-white px-3 text-left text-[13px] font-medium text-[#2F453B] transition-colors hover:bg-[#F2F6F0] hover:text-[#172B22]"
        >
          <LogOut className="h-4 w-4 text-[#687D72]" strokeWidth={1.65} />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[256px]">
        {navContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div
            className="fixed inset-0 bg-[#172B22]/25 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="ab-dialog-enter fixed inset-y-0 left-0 w-[268px] max-w-[85vw] shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
