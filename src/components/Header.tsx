import {
  Bookmark,
  Calculator,
  Download,
  ListPlus,
  Moon,
  RotateCcw,
  Sun,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import type { TabId } from '../types';
import { LogoMark } from './Logo';
import { Button, IconButton } from './ui';

interface NavItem {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'builder', label: 'Set Builder', shortLabel: 'Builder', icon: ListPlus },
  { id: 'pace', label: 'Pace Calculator', shortLabel: 'Pace', icon: Calculator },
  { id: 'splits', label: 'Split Generator', shortLabel: 'Splits', icon: Timer },
  { id: 'saved', label: 'Saved Workouts', shortLabel: 'Saved', icon: Bookmark },
];

interface HeaderProps {
  activeTab: TabId;
  theme: 'light' | 'dark';
  onNavigate: (tab: TabId) => void;
  onToggleTheme: () => void;
  onReset: () => void;
  onExport: () => void;
}

export function Header({
  activeTab,
  theme,
  onNavigate,
  onToggleTheme,
  onReset,
  onExport,
}: HeaderProps) {
  const nextThemeLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => onNavigate('builder')}
            aria-label="SplitLab — go to Set Builder"
          >
            <LogoMark size={32} />
            <span className="brand-name">SplitLab</span>
          </button>

          <nav className="desktop-nav" aria-label="Primary navigation">
            <div className="nav-pill">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-tab ${active ? 'is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onNavigate(item.id)}
                  >
                    <Icon size={15} strokeWidth={2.1} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="topbar-actions">
            <IconButton
              label={nextThemeLabel}
              variant="ghost"
              className="theme-toggle"
              onClick={onToggleTheme}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </IconButton>
            <Button
              variant="ghost"
              icon={RotateCcw}
              onClick={onReset}
              className="reset-btn"
              aria-label="Reset workout"
              title="Reset workout"
            >
              Reset
            </Button>
            <Button variant="primary" icon={Download} onClick={onExport} className="export-btn">
              Export
            </Button>
          </div>
        </div>
      </header>

      <nav className="mobile-dock" aria-label="Primary navigation mobile">
        <div className="dock-inner">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`dock-tab ${active ? 'is-active' : ''}`}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <span className="dock-icon" aria-hidden="true">
                  <Icon size={19} strokeWidth={2} />
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
