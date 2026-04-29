import type { ModuleCardDefinition } from "./ModuleMap";

interface ModuleCardStat {
  id: string;
  mastery: number;
  itemCount: number;
}

interface ModuleCardsProps {
  modules: ModuleCardDefinition[];
  stats: ModuleCardStat[];
  activeModuleId: string;
  onSelectModule: (moduleId: string) => void;
}

function toMasteryLabel(value: number): string {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

export function ModuleCards({ modules, stats, activeModuleId, onSelectModule }: ModuleCardsProps) {
  return (
    <section className="surface module-cards-surface" aria-label="Module cards">
      <div className="surface-headline">
        <h2>Module Map</h2>
        <p>Jump into any menu category and train targeted language for service.</p>
      </div>

      <div className="module-card-grid">
        {modules.map((module) => {
          const details = stats.find((entry) => entry.id === module.id);
          const mastery = details?.mastery ?? 0;
          const itemCount = details?.itemCount ?? 0;
          const isActive = module.id === activeModuleId;
          const Icon = module.icon;

          return (
            <button
              key={module.id}
              type="button"
              className={`module-card ${isActive ? "is-active" : ""}`}
              onClick={() => onSelectModule(module.id)}
            >
              <span className="module-card-icon">
                <Icon size={18} />
              </span>
              <span className="module-card-copy">
                <span className="module-card-title">{module.title}</span>
                <span className="module-card-subtitle">{module.subtitle}</span>
                <span className="module-card-meta">
                  {toMasteryLabel(mastery)} mastery · {itemCount} cards
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
