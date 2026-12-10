"use client";

import { Armchair, Building2, Search, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDateRange } from "@/lib/format";
import {
  MarketplaceSearchForm,
  MarketplaceSearchProvider,
  MarketplaceSearchTabs,
  useMarketplaceSearch,
} from "./marketplace-search";

type SearchField = "where" | "when" | "who";

function formatCompactDateRange(start: string, end: string): string {
  const first = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end || start}T00:00:00Z`);
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime())) {
    return "Anytime";
  }
  const formatter = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const label = formatter.format(first);
  if (!end || start === end) {
    return label;
  }
  const endLabel =
    start.slice(0, 7) === end.slice(0, 7) ? String(last.getUTCDate()) : formatter.format(last);
  return `${label} – ${endLabel}`;
}

function SearchEditor({ field, onComplete }: { field: SearchField; onComplete: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const selector =
      field === "when"
        ? ".custom-date-trigger"
        : field === "who"
          ? ".custom-count-trigger"
          : ".custom-select-trigger";
    const frame = requestAnimationFrame(() => {
      const target = containerRef.current?.querySelector<HTMLElement>(selector);
      if (!target) {
        return;
      }
      if (target.getAttribute("aria-expanded") !== "true") {
        target.click();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [field]);

  return (
    <div ref={containerRef} className="yard-search-editor">
      <MarketplaceSearchForm onComplete={onComplete} />
    </div>
  );
}

export function SearchNavigation() {
  const path = usePathname();
  const params = useSearchParams();
  const draft = useMarketplaceSearch();
  const [collapsed, setCollapsed] = useState(false);
  const [openState, setOpenState] = useState<{ path: string; field: SearchField } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<SearchField | null>(null);

  const isHome = path === "/";
  const isCompact = !isHome || collapsed;
  const activeField = openState && openState.path === path ? openState.field : null;
  const isExpanded = activeField !== null && isCompact;

  const isEquipment = isHome
    ? draft.activeTab === "equipment"
    : params.get("mode") === "equipment" || path.startsWith("/equipment");
  const city = isHome
    ? isEquipment
      ? draft.equipCity
      : draft.venueCity
    : params.get("city") || "";
  const date = isHome
    ? isEquipment
      ? draft.equipDate
      : draft.venueDate
    : params.get("date") || "";
  const endDate = isHome
    ? isEquipment
      ? draft.equipEndDate
      : draft.venueEndDate
    : params.get("endDate") || "";
  const count = isHome
    ? isEquipment
      ? draft.qty
      : draft.guests
    : params.get(isEquipment ? "qty" : "guests") || "";

  const ModeIcon = isEquipment ? Armchair : Building2;

  const closeEditor = useCallback((restoreFocus = true) => {
    setOpenState(null);
    if (!restoreFocus || !lastTriggerRef.current) {
      return;
    }
    const triggerField = lastTriggerRef.current;
    requestAnimationFrame(() => {
      rootRef.current
        ?.querySelector<HTMLButtonElement>(`button[data-search-trigger="${triggerField}"]`)
        ?.focus();
    });
  }, []);

  const openEditor = (field: SearchField) => {
    lastTriggerRef.current = field;
    setOpenState({ path, field });
  };

  // Observe homepage hero search pill to collapse smoothly into the sticky header.
  useEffect(() => {
    if (!isHome) {
      return;
    }

    const anchor = document.getElementById("home-marketplace-search");
    if (!anchor) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) {
          return;
        }
        const rect = entry.boundingClientRect;
        const passedHeader =
          window.scrollY > 24 &&
          rect.height > 0 &&
          !entry.isIntersecting &&
          rect.bottom <= 76;
        setCollapsed(passedHeader);
        if (!passedHeader) {
          setOpenState(null);
        }
      },
      {
        rootMargin: "-68px 0px 0px 0px",
        threshold: 0,
      },
    );

    observer.observe(anchor);
    return () => observer.disconnect();
  }, [isHome]);

  // Dismiss expanded search drawer on Escape (unless a nested dialog/listbox handles it).
  useEffect(() => {
    if (!isExpanded) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) {
        return;
      }
      if (rootRef.current?.querySelector('[role="dialog"], dialog[open], [role="listbox"]')) {
        return;
      }
      event.stopPropagation();
      closeEditor(true);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded, closeEditor]);

  const editorContent = activeField ? (
    <>
      <MarketplaceSearchTabs />
      <div
        className="yard-search-backdrop"
        aria-hidden="true"
        onClick={() => closeEditor(false)}
      />
      <section
        className="yard-search-panel"
        id="yard-search-panel"
        aria-label="Edit marketplace search"
      >
        <div className="container">
          <div className="yard-search-panel-mobile-bar">
            <span className="yard-search-panel-title">Edit search</span>
            <button
              type="button"
              className="yard-search-close"
              aria-label="Close search"
              onClick={() => closeEditor(true)}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <SearchEditor field={activeField} onComplete={() => closeEditor(false)} />
        </div>
      </section>
    </>
  ) : null;

  return (
    <div
      className="yard-search-navigation"
      ref={rootRef}
      data-expanded={isExpanded}
      data-compact={isCompact && !isExpanded}
    >
      {isExpanded ? (
        isHome ? (
          editorContent
        ) : (
          <MarketplaceSearchProvider initial={new URLSearchParams(params.toString())}>
            {editorContent}
          </MarketplaceSearchProvider>
        )
      ) : isCompact ? (
        <div className="yard-compact-search" role="search" aria-label="Marketplace search">
          <button
            type="button"
            className="yard-compact-segment"
            data-search-trigger="where"
            aria-label={`Change location: ${city || "Anywhere"}`}
            aria-expanded={false}
            aria-controls="yard-search-panel"
            onClick={() => openEditor("where")}
          >
            <ModeIcon size={18} strokeWidth={2} aria-hidden="true" />
            <span>{city || "Anywhere"}</span>
          </button>
          <span className="yard-compact-divider" aria-hidden="true" />
          <button
            type="button"
            className="yard-compact-segment"
            data-search-trigger="when"
            aria-label={`Change dates: ${date ? formatDateRange(date, endDate) : "Anytime"}`}
            aria-expanded={false}
            aria-controls="yard-search-panel"
            onClick={() => openEditor("when")}
          >
            <span>{date ? formatCompactDateRange(date, endDate) : "Anytime"}</span>
          </button>
          <span className="yard-compact-divider" aria-hidden="true" />
          <button
            type="button"
            className="yard-compact-segment yard-compact-segment-muted"
            data-search-trigger="who"
            data-filled={Boolean(count)}
            aria-label={isEquipment ? "Change quantity" : "Change guests"}
            aria-expanded={false}
            aria-controls="yard-search-panel"
            onClick={() => openEditor("who")}
          >
            <span>
              {count
                ? `${count} ${isEquipment ? "items" : "guests"}`
                : isEquipment
                  ? "Add quantity"
                  : "Add guests"}
            </span>
          </button>
          <button
            type="button"
            className="yard-compact-submit"
            aria-label="Edit search"
            aria-expanded={false}
            aria-controls="yard-search-panel"
            onClick={() => openEditor("where")}
          >
            <Search size={15} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <MarketplaceSearchTabs />
      )}
    </div>
  );
}
