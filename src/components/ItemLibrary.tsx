import { Search } from "lucide-react";
import type { TrainingItem } from "../data/types";

interface ItemLibraryProps {
  query: string;
  onQueryChange: (value: string) => void;
  items: TrainingItem[];
}

export function ItemLibrary({ query, onQueryChange, items }: ItemLibraryProps) {
  return (
    <section className="surface library-surface" aria-label="Item library">
      <div className="surface-headline">
        <h2>Item Library</h2>
        <p>Search dish names, ingredients, or selling points while you train.</p>
      </div>

      <label className="search-field" htmlFor="menu-item-search">
        <Search size={16} />
        <input
          id="menu-item-search"
          name="menu-item-search"
          type="search"
          placeholder="Search menu items, components, pairings..."
          value={query}
          onChange={(event: { target: { value: string } }) => onQueryChange(event.target.value)}
        />
      </label>

      <ul className="library-list">
        {items.map((item) => (
          <li key={item.id} className="library-item">
            <div className="library-item-header">
              <h3>{item.name}</h3>
              <span>{item.priceText || "—"}</span>
            </div>
            <p>{item.description}</p>
            <div className="library-item-tags">
              <span>{item.section}</span>
              {item.components.slice(0, 2).map((component) => (
                <span key={`${item.id}-${component}`}>{component}</span>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {items.length === 0 ? (
        <div className="empty-state">No matching items yet. Try another query or module.</div>
      ) : null}
    </section>
  );
}
