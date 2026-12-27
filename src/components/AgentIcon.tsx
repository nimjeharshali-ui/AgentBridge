import {
  BedDouble,
  CalendarDays,
  Compass,
  Feather,
  FileText,
  Mail,
  Plane,
  TrainFront,
  Wallet,
} from 'lucide-react';
import type { AgentIconKey } from '../types/agentBridge';

interface AgentIconProps {
  icon: AgentIconKey;
  size?: 'sm' | 'md' | 'lg';
}

const ICON_MAP = {
  plane: Plane,
  bed: BedDouble,
  train: TrainFront,
  compass: Compass,
  feather: Feather,
  calendar: CalendarDays,
  wallet: Wallet,
  mail: Mail,
  file: FileText,
};

export function AgentIcon({ icon, size = 'md' }: AgentIconProps) {
  const Icon = ICON_MAP[icon] ?? Compass;

  const containerClass =
    size === 'sm'
      ? 'h-9 w-9 rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 rounded-xl'
        : 'h-10 w-10 rounded-lg';

  const iconClass =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-5 w-5' : 'h-[18px] w-[18px]';

  return (
    <div
      className={`${containerClass} flex shrink-0 items-center justify-center bg-[#F1F5EE] text-[#244D3A] border border-[#E2E9DE]`}
      aria-hidden="true"
    >
      <Icon className={iconClass} strokeWidth={1.65} />
    </div>
  );
}
