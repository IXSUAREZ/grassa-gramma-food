import { useMemo, useState } from "react";
import type { MenuModule, TrainingItem } from "./data/types";
import { trainingItems } from "./data/menu";
import { AppShell } from "./components/AppShell";
import { ItemLibrary } from "./components/ItemLibrary";
import { LessonLauncher } from "./components/LessonLauncher";
import { MODULE_CARD_DEFINITIONS } from "./components/ModuleMap";
import { ModuleCards } from "./components/ModuleCards";
import { SkillPath } from "./components/SkillPath";
import { useTrainingBridge } from "./components/stateBridge";

function normalizeText(text: string): string {
  return text.trim().toLowerCase();
}

function matchesQuery(item: TrainingItem, query: string): boolean {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return true;
  }

  const fields = [
    item.name,
    item.description,
    item.section,
    item.easySell,
    item.winePairing,
    ...item.components,
  ]
    .join(" ")
    .toLowerCase();

  return fields.includes(normalizedQuery);
}

function matchesModules(item: TrainingItem, moduleFilters: MenuModule[]): boolean {
  return moduleFilters.includes(item.module);
}

function getCardMastery(moduleId: string, lessonIds: MenuModule[], source: Record<string, number>): number {
  const directValue = source[moduleId];
  if (typeof directValue === "number") {
    return Math.max(0, Math.min(1, directValue));
  }

  const values = lessonIds
    .map((lessonId) => source[lessonId])
    .filter((value): value is number => typeof value === "number");

  if (values.length === 0) {
    return 0;
  }

  const total = values.reduce((accumulator, value) => accumulator + value, 0);
  return Math.max(0, Math.min(1, total / values.length));
}

const allTrainingItems: TrainingItem[] = trainingItems.map((item) => ({
  ...item,
  components: [...item.components],
}));

export default function App() {
  const [activeModuleId, setActiveModuleId] = useState(MODULE_CARD_DEFINITIONS[0]?.id ?? "appetizers");
  const [query, setQuery] = useState("");
  const trainingState = useTrainingBridge(allTrainingItems);

  const activeModule = useMemo(
    () =>
      MODULE_CARD_DEFINITIONS.find((module) => module.id === activeModuleId) ??
      MODULE_CARD_DEFINITIONS[0],
    [activeModuleId],
  );

  const moduleStats = useMemo(() => {
    return MODULE_CARD_DEFINITIONS.map((module) => {
      const itemsForModule = allTrainingItems.filter((item) => matchesModules(item, module.lessons));
      const fallbackItems = module.id === "mixed-review" ? allTrainingItems : itemsForModule;
      return {
        id: module.id,
        mastery: getCardMastery(module.id, module.lessons, trainingState.masteryByModule),
        itemCount: fallbackItems.length,
      };
    });
  }, [trainingState.masteryByModule]);

  const lessonPool = useMemo(() => {
    if (!activeModule) {
      return [];
    }
    const moduleScopedItems = allTrainingItems.filter((item) => matchesModules(item, activeModule.lessons));
    return activeModule.id === "mixed-review" ? allTrainingItems : moduleScopedItems;
  }, [activeModule]);

  const visibleItems = useMemo(() => {
    if (!activeModule) {
      return [];
    }

    return lessonPool.filter((item) => matchesQuery(item, query));
  }, [lessonPool, query]);

  if (!activeModule) {
    return null;
  }

  const activeModuleStats = moduleStats.find((entry) => entry.id === activeModule.id) ?? {
    id: activeModule.id,
    mastery: 0,
    itemCount: 0,
  };

  return (
    <AppShell
      moduleCount={MODULE_CARD_DEFINITIONS.length}
      itemCount={allTrainingItems.length}
      xp={trainingState.xp}
      streak={trainingState.streak}
      leftRail={
        <SkillPath
          modules={MODULE_CARD_DEFINITIONS}
          nodes={moduleStats}
          activeModuleId={activeModule.id}
          onSelectModule={setActiveModuleId}
        />
      }
      centerContent={
        <>
          <ModuleCards
            modules={MODULE_CARD_DEFINITIONS}
            stats={moduleStats}
            activeModuleId={activeModule.id}
            onSelectModule={setActiveModuleId}
          />
          <ItemLibrary query={query} onQueryChange={setQuery} items={visibleItems} />
        </>
      }
      rightRail={
        <LessonLauncher
          selectedModule={activeModule}
          mastery={activeModuleStats.mastery}
          itemCount={activeModuleStats.itemCount}
          xp={trainingState.xp}
          streak={trainingState.streak}
          lessonsDone={trainingState.lessonsDone}
          question={trainingState.activeQuestion}
          feedback={trainingState.lessonFeedback}
          onLaunchLesson={() =>
            trainingState.launchLesson({
              moduleIds: activeModule.lessons,
              lessonId: activeModule.id,
              items: lessonPool,
            })
          }
          onSubmitAnswer={trainingState.submitAnswer}
          onNextQuestion={trainingState.continueLesson}
        />
      }
    />
  );
}
