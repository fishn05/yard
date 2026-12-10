export type SkeletonVariant =
  | "page"
  | "home"
  | "form"
  | "auth"
  | "map"
  | "listing"
  | "storefront"
  | "list"
  | "detail";

function SkeletonCards() {
  return (
    <div className="skeleton-grid" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div className="skeleton-card" key={index}>
          <div className="skeleton-card-media" />
          <div className="skeleton-line skeleton-line-title" />
          <div className="skeleton-line skeleton-line-short" />
          <div className="skeleton-line skeleton-line-short" />
        </div>
      ))}
    </div>
  );
}

export function ContentSkeleton() {
  return (
    <div className="content-skeleton" role="status" aria-label="Loading content" aria-busy="true">
      <div className="skeleton-stack" aria-hidden="true">
        <div className="skeleton-line skeleton-line-title" />
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-line-short" />
      </div>
      <SkeletonCards />
    </div>
  );
}

export function PageSkeleton({ variant = "page" }: { variant?: SkeletonVariant }) {
  if (variant === "home") {
    return (
      <main
        id="main-content"
        className="home-skeleton"
        aria-busy="true"
        role="status"
        aria-label="Loading homepage"
      >
        <div className="discovery-hero container" aria-hidden="true">
          <div className="skeleton-stack skeleton-intro">
            <div className="skeleton-line skeleton-heading" />
            <div className="skeleton-line" />
          </div>
          <div className="search-bar-pill skeleton-search">
            {[0, 1, 2].map((index) => (
              <div className="search-segment" key={index}>
                <div className="skeleton-stack">
                  <div className="skeleton-line skeleton-line-short" />
                  <div className="skeleton-line" />
                </div>
              </div>
            ))}
            <div className="skeleton-line skeleton-search-button" />
          </div>
          <div className="skeleton-line skeleton-nearby" />
        </div>
        <div className="discovery-sections container" aria-hidden="true">
          <div className="promo-banner">
            <div className="promo-banner-copy">
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line skeleton-heading" />
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line skeleton-search-button" />
            </div>
            <div className="skeleton-media skeleton-promo-media" />
          </div>
          <div className="skeleton-stack">
            <div className="skeleton-line skeleton-heading" />
            <div className="skeleton-line skeleton-line-short" />
          </div>
          <SkeletonCards />
        </div>
      </main>
    );
  }

  if (variant === "map") {
    return (
      <main
        id="main-content"
        className="yard-map-shell"
        aria-busy="true"
        role="status"
        aria-label="Loading map"
      >
        <div className="yard-map-layout" aria-hidden="true">
          <aside className="yard-map-sidebar">
            <div className="yard-map-toolbar">
              <div className="yard-map-controls">
                <div className="skeleton-line skeleton-map-search" />
                <div className="skeleton-line skeleton-map-filter" />
              </div>
            </div>
            <div className="yard-map-results">
              <div className="skeleton-stack skeleton-map-head">
                <div className="skeleton-line skeleton-line-title" />
                <div className="skeleton-line skeleton-line-short" />
              </div>
              <div className="yard-map-results-list">
                {[0, 1, 2, 3].map((index) => (
                  <div className="yard-map-result skeleton-map-card" key={index}>
                    <div className="skeleton-media skeleton-map-thumb" />
                    <div className="yard-map-result-copy">
                      <div className="skeleton-stack">
                        <div className="skeleton-line skeleton-line-title" />
                        <div className="skeleton-line skeleton-line-short" />
                      </div>
                      <div className="skeleton-line skeleton-line-short" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
          <section className="yard-map-pane">
            <div className="skeleton-media skeleton-map-canvas" />
          </section>
        </div>
      </main>
    );
  }

  if (variant === "auth") {
    return (
      <main
        id="main-content"
        className="auth-page"
        aria-busy="true"
        role="status"
        aria-label="Loading account form"
      >
        <section className="auth-card" aria-hidden="true">
          <div className="skeleton-stack">
            <div className="skeleton-line skeleton-heading" />
            <div className="skeleton-line skeleton-line-short" />
          </div>
          <div className="skeleton-stack skeleton-auth-fields">
            {[0, 1].map((index) => (
              <div className="skeleton-stack" key={index}>
                <div className="skeleton-line skeleton-line-short" />
                <div className="skeleton-line skeleton-field" />
              </div>
            ))}
            <div className="skeleton-line skeleton-full-button" />
          </div>
        </section>
      </main>
    );
  }

  if (variant === "listing" || variant === "storefront") {
    return (
      <main
        id="main-content"
        className="container listing-page"
        aria-busy="true"
        role="status"
        aria-label={variant === "storefront" ? "Loading business storefront" : "Loading listing"}
      >
        <div className="listing-page-heading" aria-hidden="true">
          <div className="skeleton-line skeleton-back-link" />
          <div className="listing-title-row">
            <div className="skeleton-stack skeleton-title-block">
              <div className="skeleton-line skeleton-heading" />
              <div className="skeleton-line skeleton-line-short" />
            </div>
            <div className="skeleton-line skeleton-pill-btn" />
          </div>
        </div>
        <div className="listing-hero-frame" aria-hidden="true">
          <div
            className={`skeleton-media ${variant === "storefront" ? "storefront-hero-cover" : "listing-detail-cover"}`}
          />
        </div>
        <div className="listing-detail-layout" aria-hidden="true">
          <div className="listing-main-column skeleton-stack skeleton-main-gap">
            <div className="skeleton-host-bar">
              <div className="skeleton-avatar" />
              <div className="skeleton-stack skeleton-title-block">
                <div className="skeleton-line skeleton-line-title" />
                <div className="skeleton-line skeleton-line-short" />
              </div>
            </div>
            <div className="skeleton-stack">
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line" />
              <div className="skeleton-line" />
              <div className="skeleton-line skeleton-line-short" />
            </div>
            {variant === "listing" ? (
              <div className="skeleton-media skeleton-calendar-box" />
            ) : (
              <SkeletonCards />
            )}
          </div>
          <aside className="listing-request">
            <div className="listing-request-card">
              <div className="skeleton-stack">
                <div className="skeleton-line skeleton-line-title" />
                <div className="skeleton-line skeleton-line-short" />
              </div>
              <div className="skeleton-stack">
                <div className="skeleton-line skeleton-field" />
                <div className="skeleton-line skeleton-field" />
                <div className="skeleton-line skeleton-full-button" />
              </div>
            </div>
          </aside>
        </div>
      </main>
    );
  }

  if (variant === "list") {
    return (
      <main
        id="main-content"
        className="container yard-page"
        aria-busy="true"
        role="status"
        aria-label="Loading list"
      >
        <div className="skeleton-stack" aria-hidden="true">
          <div className="skeleton-line skeleton-heading" />
          <div className="skeleton-line skeleton-line-short" />
        </div>
        <div className="request-list" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div className="request-list-row" key={index}>
              <div className="skeleton-media skeleton-row-thumb" />
              <div className="skeleton-stack skeleton-title-block">
                <div className="skeleton-line skeleton-badge" />
                <div className="skeleton-line skeleton-line-title" />
                <div className="skeleton-line skeleton-line-short" />
              </div>
              <div className="skeleton-line skeleton-pill-btn" />
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (variant === "detail") {
    return (
      <main
        id="main-content"
        className="container yard-page"
        aria-busy="true"
        role="status"
        aria-label="Loading details"
      >
        <div className="skeleton-stack" aria-hidden="true">
          <div className="skeleton-line skeleton-heading" />
          <div className="skeleton-line skeleton-line-short" />
        </div>
        <div className="yard-two-column" aria-hidden="true">
          <div className="yard-stack">
            <div className="yard-panel">
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line" />
              <div className="skeleton-line skeleton-line-short" />
            </div>
            <div className="yard-panel">
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line" />
            </div>
          </div>
          <div className="yard-panel">
            <div className="skeleton-line skeleton-line-title" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line skeleton-full-button" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className={`container yard-page page-skeleton page-skeleton-${variant}`}
      aria-busy="true"
      role="status"
      aria-label="Loading page"
    >
      <div className="skeleton-stack" aria-hidden="true">
        <div className="skeleton-line skeleton-heading" />
        <div className="skeleton-line skeleton-line-short" />
      </div>
      {variant === "form" ? (
        <div className="skeleton-form skeleton-stack" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div className="skeleton-stack" key={index}>
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line skeleton-field" />
            </div>
          ))}
          <div className="skeleton-line skeleton-search-button" />
        </div>
      ) : (
        <SkeletonCards />
      )}
    </main>
  );
}
