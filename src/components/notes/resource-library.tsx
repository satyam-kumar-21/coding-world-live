"use client";

import { Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { learningResources, noteCategories } from "@/lib/notes";

export function ResourceLibrary() {
  const [category, setCategory] = useState<(typeof noteCategories)[number]>("All");
  const [query, setQuery] = useState("");

  const resources = useMemo(() => {
    const term = query.trim().toLowerCase();
    return learningResources.filter((resource) => {
      const inCategory = category === "All" || resource.category === category;
      const inQuery = !term || `${resource.title} ${resource.description} ${resource.category}`.toLowerCase().includes(term);
      return inCategory && inQuery;
    });
  }, [category, query]);

  return (
    <div className="resource-library">
      <label className="search-field">
        <Search size={18} aria-hidden="true" />
        <span className="sr-only">Search notes and resources</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a topic or resource"
        />
        <kbd>⌕</kbd>
      </label>
      <div className="filter-list" aria-label="Filter by category">
        {noteCategories.map((item) => (
          <button
            key={item}
            type="button"
            className={category === item ? "filter-active" : ""}
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {resources.length > 0 ? (
        <div className="resource-grid" aria-live="polite">
          {resources.map((resource, index) => (
            <article className="resource-card" key={resource.title}>
              <div className="resource-card-top">
                <span className="resource-count">RESOURCE / {String(index + 1).padStart(2, "0")}</span>
                <Sparkles size={16} aria-hidden="true" />
              </div>
              <span className="resource-category">{resource.category}</span>
              <h2>{resource.title}</h2>
              <p>{resource.description}</p>
              <div className="resource-card-bottom">
                <span>{resource.readTime}</span>
                <span className="in-preparation">{resource.status}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="resource-empty" role="status">
          <Search size={24} aria-hidden="true" />
          <h2>No matching resources</h2>
          <p>Try a different search or select another category.</p>
          <button type="button" onClick={() => { setQuery(""); setCategory("All"); }}>
            Clear filters
          </button>
        </div>
      )}
      <p className="library-note">Resources shown here are planned topics only. No PDFs or downloadable materials are available yet.</p>
    </div>
  );
}
