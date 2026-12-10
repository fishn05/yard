"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export interface HorizontalScrollerProps {
  children: ReactNode;
  ariaLabel?: string;
  header?: ReactNode;
  actions?: ReactNode;
  bleed?: boolean;
}

export function HorizontalScroller({
  children,
  ariaLabel = "items",
  header,
  actions,
  bleed = false,
}: HorizontalScrollerProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      return;
    }
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) {
      return;
    }
    const rafId = window.requestAnimationFrame(updateScrollState);
    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateScrollState) : null;
    observer?.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      observer?.disconnect();
    };
  }, [updateScrollState, children]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) {
      return;
    }
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const scrollable = canScrollLeft || canScrollRight;

  return (
    <div>
      {header || actions ? (
        <div className="shelf-header">
          <div style={{ minWidth: 0 }}>{header}</div>
          <div className="shelf-actions">
            {actions}
            {scrollable ? (
              <div className="shelf-arrows">
                <button
                  type="button"
                  className="shelf-arrow-btn"
                  disabled={!canScrollLeft}
                  aria-label={`Scroll ${ariaLabel} left`}
                  onClick={() => scrollByPage(-1)}
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="shelf-arrow-btn"
                  disabled={!canScrollRight}
                  aria-label={`Scroll ${ariaLabel} right`}
                  onClick={() => scrollByPage(1)}
                >
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        ref={trackRef}
        className="shelf-track no-scrollbar"
        data-bleed={bleed}
      >
        {children}
      </div>
    </div>
  );
}
