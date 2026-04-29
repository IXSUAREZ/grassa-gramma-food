import { ChefHat, Home, LibraryBig, Rows3, Trophy } from "lucide-react";
import type { PropsWithChildren, ReactNode } from "react";

interface AppShellProps extends PropsWithChildren {
  moduleCount: number;
  itemCount: number;
  xp: number;
  streak: number;
  leftRail: ReactNode;
  centerContent: ReactNode;
  rightRail: ReactNode;
}

export function AppShell({
  moduleCount,
  itemCount,
  xp,
  streak,
  leftRail,
  centerContent,
  rightRail,
}: AppShellProps) {
  return (
    <div className="app-shell">
      <header className="app-topbar">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">
            <ChefHat size={20} />
          </span>
          <div className="brand-copy">
            <h1>Grassa Gramma Trainer</h1>
            <p>Floor-ready menu fluency, one lesson at a time.</p>
          </div>
        </div>

        <div className="topbar-metrics" aria-label="Training summary">
          <div>
            <Rows3 size={14} />
            <span>{moduleCount} modules</span>
          </div>
          <div>
            <LibraryBig size={14} />
            <span>{itemCount} items</span>
          </div>
          <div>
            <Trophy size={14} />
            <span>{xp} XP</span>
          </div>
          <div>
            <Home size={14} />
            <span>{streak} streak</span>
          </div>
        </div>
      </header>

      <main className="app-content">
        <div className="app-column app-column-left">{leftRail}</div>
        <div className="app-column app-column-center">{centerContent}</div>
        <div className="app-column app-column-right">{rightRail}</div>
      </main>
    </div>
  );
}
