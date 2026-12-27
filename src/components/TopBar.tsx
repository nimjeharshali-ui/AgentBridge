import { Bell, Check, LogOut, Menu, Search, Settings, UserPen, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  ActivityEvent,
  Agent,
  NavPage,
  NotificationItem,
  UserProfile,
} from '../types/agentBridge';
import { AgentIcon } from './AgentIcon';
import { UserAvatar } from './UserAvatar';

interface TopBarProps {
  currentPage: NavPage;
  onOpenMobileMenu: () => void;
  onNavigate: (page: NavPage) => void;
  agents: Agent[];
  activities: ActivityEvent[];
  notifications: NotificationItem[];
  onMarkAllNotificationsRead: () => void;
  onOpenNotification: (notification: NotificationItem) => void;
  onSelectAgent: (agent: Agent) => void;
  onRequestLogout: () => void;
  user: UserProfile;
}

const PAGE_LABELS: Record<NavPage, string> = {
  home: 'Home',
  discover: 'Discover Agents',
  connections: 'My Connections',
  tasks: 'My Tasks',
  results: 'Results',
  trust: 'Trust Center',
  activity: 'Activity',
  'edit-profile': 'Edit Profile',
  settings: 'Settings',
};

export function TopBar({
  currentPage,
  onOpenMobileMenu,
  onNavigate,
  agents,
  activities,
  notifications,
  onMarkAllNotificationsRead,
  onOpenNotification,
  onSelectAgent,
  onRequestLogout,
  user,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const matchedAgents = q
    ? agents
        .filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.shortTagline.toLowerCase().includes(q) ||
            a.whatItDoes.toLowerCase().includes(q) ||
            a.category.toLowerCase().includes(q)
        )
        .slice(0, 4)
    : [];
  const matchedActivities = q
    ? activities
        .filter(
          (act) =>
            act.title.toLowerCase().includes(q) ||
            act.description.toLowerCase().includes(q)
        )
        .slice(0, 3)
    : [];

  return (
    <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 border-b border-[#E3EAE0] bg-[#F4F7F1]/94 px-4 backdrop-blur-sm sm:gap-4 sm:px-10 lg:px-12">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E0E7DD] bg-white text-[#172B22] transition-colors hover:border-[#C2D0BD]"
        >
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.65} />
        </button>
        <p className="truncate font-display text-[15px] font-medium tracking-[-0.01em] text-[#496054]">
          {PAGE_LABELS[currentPage]}
        </p>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Search */}
        <div ref={searchRef} className="relative hidden sm:block">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#73887D]"
              strokeWidth={1.65}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              placeholder="Search agents..."
              aria-label="Search agents or activity"
              className="h-10 w-56 md:w-64 rounded-lg border border-[#E0E7DD] bg-white pl-10 pr-8 text-[13.5px] text-[#172B22] placeholder:text-[#7D9186] transition-colors hover:border-[#C8D4C4] focus:border-[#244D3A] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 rounded p-0.5 text-[#687D72] hover:text-[#172B22]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {searchFocused && q.length > 0 && (
            <div className="ab-dialog-enter absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#DFE6DC] bg-white shadow-[0_12px_32px_-8px_rgba(23,43,34,0.12)]">
              {matchedAgents.length === 0 && matchedActivities.length === 0 ? (
                <div className="px-4 py-7 text-center text-[13.5px] text-[#687D72]">
                  No matches found for &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="max-h-96 overflow-y-auto divide-y divide-[#EFF3ED]">
                  {matchedAgents.length > 0 && (
                    <div className="p-2">
                      <p className="px-2.5 pb-1.5 pt-1 text-[12px] font-medium text-[#687D72]">
                        Agents
                      </p>
                      {matchedAgents.map((agent) => (
                        <button
                          key={agent.id}
                          type="button"
                          onClick={() => {
                            onSelectAgent(agent);
                            setSearchFocused(false);
                            setSearchQuery('');
                          }}
                          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#F4F7F1]"
                        >
                          <AgentIcon icon={agent.icon} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-medium text-[#172B22]">
                              {agent.name}
                            </p>
                            <p className="truncate text-[12px] text-[#687D72]">
                              {agent.listingType === 'published' ? 'Published Agent' : 'Demo Agent'} · {agent.connected ? 'Connected' : 'Not Connected'}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedActivities.length > 0 && (
                    <div className="p-2">
                      <p className="px-2.5 pb-1.5 pt-1 text-[12px] font-medium text-[#687D72]">
                        Activity
                      </p>
                      {matchedActivities.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            onNavigate('activity');
                            setSearchFocused(false);
                            setSearchQuery('');
                          }}
                          className="flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[#F4F7F1]"
                        >
                          <p className="truncate text-[13px] font-medium text-[#172B22]">
                            {act.title}
                          </p>
                          <p className="truncate text-[12px] text-[#687D72]">
                            {act.dateGroup} · {act.timestamp}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications with truthful empty state */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setProfileOpen(false);
            }}
            aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
            aria-expanded={notifOpen}
            className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#E0E7DD] bg-white text-[#496054] transition-colors hover:border-[#C8D4C4] hover:text-[#172B22]"
          >
            <Bell className="h-[17px] w-[17px]" strokeWidth={1.6} />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#244D3A] px-1 text-[10px] font-semibold text-white tabular-nums ring-2 ring-[#F4F7F1]"
              >
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="ab-dialog-enter absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#DFE6DC] bg-white shadow-[0_12px_32px_-8px_rgba(23,43,34,0.12)]">
              <div className="flex items-center justify-between border-b border-[#EFF3ED] px-4 py-3.5">
                <span className="font-display text-[13.5px] font-semibold text-[#172B22]">
                  Updates
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="flex items-center gap-1 text-[12px] font-medium text-[#244D3A] hover:underline whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <p className="text-[13.5px] font-medium text-[#172B22]">You’re all caught up</p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#687D72]">
                    Updates will appear here when you start a task or connect an agent.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EFF3ED] max-h-80 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onOpenNotification(n);
                        setNotifOpen(false);
                      }}
                      className={`flex w-full flex-col gap-1 px-4 py-3.5 text-left transition-colors hover:bg-[#F6F9F4] ${
                        !n.read ? 'bg-[#FAFBF9]' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-[13.5px] text-[#172B22] ${
                            !n.read ? 'font-semibold' : 'font-medium'
                          }`}
                        >
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[11.5px] text-[#687D72] tabular-nums">
                          {n.timeAgo}
                        </span>
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-[#496054]">{n.message}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            className="flex h-10 items-center gap-2.5 rounded-lg border border-[#E0E7DD] bg-white pl-2 pr-3.5 text-left transition-colors hover:border-[#C8D4C4]"
          >
            <UserAvatar name={user.name} avatarUrl={user.avatarUrl} size="xs" />
            <span className="hidden md:inline text-[13.5px] font-medium text-[#172B22] whitespace-nowrap">
              {user.name}
            </span>
          </button>

          {profileOpen && (
            <div className="ab-dialog-enter absolute right-0 mt-2 w-60 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#DFE6DC] bg-white shadow-[0_12px_32px_-8px_rgba(23,43,34,0.12)]">
              <div className="border-b border-[#EFF3ED] px-4 py-3.5">
                <p className="truncate text-[13.5px] font-semibold text-[#172B22]">{user.name}</p>
                <p className="truncate text-[12px] text-[#687D72] mt-0.5">{user.email}</p>
              </div>
              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('edit-profile');
                    setProfileOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22]"
                >
                  <UserPen className="h-4 w-4 text-[#687D72]" strokeWidth={1.65} />
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('settings');
                    setProfileOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] text-[#496054] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22]"
                >
                  <Settings className="h-4 w-4 text-[#687D72]" strokeWidth={1.65} />
                  Settings
                </button>
                <div className="my-1 border-t border-[#EFF3ED]" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onRequestLogout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium text-[#2F453B] transition-colors hover:bg-[#F4F7F1] hover:text-[#172B22]"
                >
                  <LogOut className="h-4 w-4 text-[#687D72]" strokeWidth={1.65} />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
