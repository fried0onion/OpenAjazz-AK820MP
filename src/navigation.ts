import {
  ArchiveRestore,
  Command,
  Keyboard,
  KeySquare,
  LayoutDashboard,
  Music,
  Palette,
  Settings,
  Sun,
  Terminal,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export type TabId =
  | 'overview'
  | 'lighting'
  | 'perKey'
  | 'music'
  | 'shortcuts'
  | 'keymap'
  | 'macros'
  | 'backup'
  | 'diagnostics'
  | 'settings';

export interface NavItem {
  id: TabId;
  label: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    title: 'Overview',
    subtitle: 'Device status, battery and hardware summary.',
    icon: LayoutDashboard,
  },
  {
    id: 'lighting',
    label: 'Lighting',
    title: 'Lighting',
    subtitle: 'Pick a firmware effect. Changes apply to the keyboard right away.',
    icon: Sun,
  },
  {
    id: 'perKey',
    label: 'Per-Key',
    title: 'Per-key RGB',
    subtitle: 'Paint keys and store a static colour map on the keyboard.',
    icon: Palette,
  },
  {
    id: 'music',
    label: 'Music',
    title: 'Music & live frames',
    subtitle: 'Host-driven lighting that follows audio or a built-in animation.',
    icon: Music,
  },
  {
    id: 'shortcuts',
    label: 'Shortcuts',
    title: 'Shortcuts',
    subtitle: 'Fixed Fn combinations and OS-mode differences.',
    icon: Command,
  },
  {
    id: 'keymap',
    label: 'Key map',
    title: 'Key map',
    subtitle: 'Physical keys, HID usages and LED slots for the AK820 Max Plus.',
    icon: KeySquare,
  },
  {
    id: 'macros',
    label: 'Macros',
    title: 'Macros',
    subtitle: 'Protocol notes — macro writing is not enabled in this release.',
    icon: Zap,
  },
  {
    id: 'backup',
    label: 'Backup & Recovery',
    title: 'Backup and Recovery',
    subtitle: 'Export and restore the settings this app can safely write.',
    icon: ArchiveRestore,
  },
  {
    id: 'diagnostics',
    label: 'Diagnostics',
    title: 'Diagnostics',
    subtitle: 'Packet log and opt-in diagnostic capture.',
    icon: Terminal,
  },
  {
    id: 'settings',
    label: 'Settings',
    title: 'Settings',
    subtitle: 'Sleep timer, key response, Fn switch and appearance.',
    icon: Settings,
  },
];

export const NAV_BY_ID = Object.fromEntries(
  NAV_ITEMS.map((item) => [item.id, item]),
) as Record<TabId, NavItem>;

export const isTabId = (value: string | null | undefined): value is TabId =>
  Boolean(value) && NAV_ITEMS.some((item) => item.id === value);

export const KEYBOARD_ICON = Keyboard;
