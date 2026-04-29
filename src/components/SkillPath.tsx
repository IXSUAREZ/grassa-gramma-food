import type { ModuleCardDefinition } from "./ModuleMap";

export interface SkillPathNode {
  id: string;
  mastery: number;
  itemCount: number;
}

interface SkillPathProps {
  modules: ModuleCardDefinition[];
  nodes: SkillPathNode[];
  activeModuleId: string;
  onSelectModule: (moduleId: string) => void;
}

function toPercentageLabel(value: number): string {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

export function SkillPath({ modules, nodes, activeModuleId, onSelectModule }: SkillPathProps) {
  return (
    <section className="surface skill-path-surface" aria-label="Training path">
      <div className="surface-headline">
        <h2>Home Skill Path</h2>
        <p>Follow the lane, build confidence, and unlock faster recall at the table.</p>
      </div>

      <ol className="skill-path-list">
        {modules.map((module, index) => {
          const node = nodes.find((entry) => entry.id === module.id);
          const mastery = node?.mastery ?? 0;
          const itemCount = node?.itemCount ?? 0;
          const Icon = module.icon;
          const isActive = module.id === activeModuleId;

          return (
            <li key={module.id} className="skill-path-step">
              {index > 0 ? <span className="skill-path-link" aria-hidden="true" /> : null}
              <button
                type="button"
                className={`skill-node ${isActive ? "is-active" : ""}`}
                onClick={() => onSelectModule(module.id)}
              >
                <span className="skill-node-ring" style={{ ["--mastery" as string]: `${mastery}` }}>
                  <Icon size={18} />
                </span>
                <span className="skill-node-copy">
                  <span className="skill-node-title">{module.title}</span>
                  <span className="skill-node-meta">
                    {toPercentageLabel(mastery)} mastery · {itemCount} items
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
