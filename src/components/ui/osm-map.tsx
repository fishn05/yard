"use client";

import type {
  GeoJSONSource,
  LngLatBounds as MapLibreLngLatBounds,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  MapMouseEvent,
  Popup as MapLibrePopup,
  StyleSpecification,
} from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface OsmMapMarker {
  id: string;
  slug?: string;
  title: string;
  subtitle?: string;
  priceLabel: string;
  pinLabel?: string;
  imageUrl?: string;
  lat: number;
  lng: number;
  href?: string;
}

export interface OsmMapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface OsmMapProps {
  markers: ReadonlyArray<OsmMapMarker>;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectMarker?: (id: string) => void;
  onBoundsChange?: (bounds: OsmMapBounds) => void;
  flyToPoint?: { lat: number; lng: number; zoom?: number } | null;
  height?: number | "100%";
  initialZoom?: number;
  interactive?: boolean;
}

interface LatLng {
  lat: number;
  lng: number;
}

const SOURCE_ID = "venues";
const DOT_LAYER_ID = "venue-dots";
const PILL_LAYER_ID = "venue-pills";
const PILL_HOVER_LAYER_ID = "venue-pills-hover";

const PILL_COLOR = "#2459d3";
const PILL_BORDER_COLOR = "#ffffff";
const PILL_TEXT_COLOR = "#ffffff";
const PILL_CANVAS_SCALE = 3;
const PILL_SIZE_DEFAULT = 1.0;
const PILL_SIZE_SELECTED = 1.15;
const PILL_SIZE_HOVER = 1.16;
const DOT_RADIUS_PX = 6;
const DOT_RADIUS_HOVER_PX = 8;
const HOVER_TRANSITION_MS = 180;

const DEFAULT_CENTER: LatLng = { lat: 10.3157, lng: 123.8854 };
const FALLBACK_STYLE = "https://tiles.openfreemap.org/styles/bright";

function computeCenter(markers: ReadonlyArray<OsmMapMarker>): LatLng {
  if (markers.length === 0) {
    return DEFAULT_CENTER;
  }
  let latSum = 0;
  let lngSum = 0;
  for (const marker of markers) {
    latSum += marker.lat;
    lngSum += marker.lng;
  }
  return {
    lat: latSum / markers.length,
    lng: lngSum / markers.length,
  };
}

function isStyleSpecification(value: unknown): value is StyleSpecification {
  return (
    typeof value === "object" &&
    value !== null &&
    "version" in value &&
    "sources" in value &&
    "layers" in value
  );
}

function isGeoJSONSource(source: unknown): source is GeoJSONSource {
  return (
    typeof source === "object" &&
    source !== null &&
    "setData" in source &&
    typeof source.setData === "function"
  );
}

function fitToMarkers(
  map: MapLibreMap,
  BoundsCtor: typeof MapLibreLngLatBounds,
  markers: ReadonlyArray<OsmMapMarker>,
  duration?: number,
): void {
  if (markers.length <= 1) {
    return;
  }
  const bounds = new BoundsCtor();
  for (const marker of markers) {
    bounds.extend([marker.lng, marker.lat]);
  }
  map.fitBounds(bounds, {
    padding: 56,
    maxZoom: 13,
    duration,
  });
}

function pillImageId(priceLabel: string): string {
  return `yard-pill-${priceLabel}`;
}

function drawPillCanvas(priceLabel: string): HTMLCanvasElement {
  const scale = PILL_CANVAS_SCALE;
  const font = `600 ${13 * scale}px 'Poppins', ui-sans-serif, system-ui, sans-serif`;

  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  let textWidth = priceLabel.length * 8 * scale;
  if (measureCtx) {
    measureCtx.font = font;
    textWidth = measureCtx.measureText(priceLabel).width;
  }

  const paddingX = 12 * scale;
  const pillHeight = 30 * scale;
  const tailHeight = 8 * scale;
  const tailHalfWidth = 6.5 * scale;
  const borderWidth = 2.5 * scale;
  const shadowPad = 6 * scale;

  const pillWidth = textWidth + paddingX * 2;
  const canvasWidth = pillWidth + borderWidth * 2 + shadowPad * 2;
  const canvasHeight = pillHeight + tailHeight + borderWidth * 2 + shadowPad * 2;

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(canvasWidth);
  canvas.height = Math.ceil(canvasHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return canvas;
  }

  const radius = pillHeight / 2;
  const cx = canvas.width / 2;
  const pillLeft = (canvas.width - pillWidth) / 2;
  const pillRight = pillLeft + pillWidth;
  const pillTop = shadowPad + borderWidth;
  const pillBottom = pillTop + pillHeight;

  ctx.beginPath();
  ctx.moveTo(pillLeft + radius, pillTop);
  ctx.lineTo(pillRight - radius, pillTop);
  ctx.arcTo(pillRight, pillTop, pillRight, pillTop + radius, radius);
  ctx.arcTo(pillRight, pillBottom, pillRight - radius, pillBottom, radius);
  ctx.lineTo(cx + tailHalfWidth, pillBottom);
  ctx.lineTo(cx, pillBottom + tailHeight);
  ctx.lineTo(cx - tailHalfWidth, pillBottom);
  ctx.lineTo(pillLeft + radius, pillBottom);
  ctx.arcTo(pillLeft, pillBottom, pillLeft, pillBottom - radius, radius);
  ctx.arcTo(pillLeft, pillTop, pillLeft + radius, pillTop, radius);
  ctx.closePath();

  ctx.save();
  ctx.shadowColor = "rgba(15, 35, 20, 0.32)";
  ctx.shadowBlur = 5 * scale;
  ctx.shadowOffsetY = 2 * scale;
  ctx.fillStyle = PILL_COLOR;
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = borderWidth;
  ctx.strokeStyle = PILL_BORDER_COLOR;
  ctx.stroke();

  ctx.font = font;
  ctx.fillStyle = PILL_TEXT_COLOR;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(priceLabel, cx, pillTop + pillHeight / 2 + 0.5 * scale);

  return canvas;
}

function registerPillImages(
  map: MapLibreMap,
  markers: ReadonlyArray<OsmMapMarker>,
  registered: Set<string>,
): void {
  const uniqueLabels = new Map<string, string>();
  for (const marker of markers) {
    const label = marker.pinLabel || marker.priceLabel;
    const id = pillImageId(label);
    uniqueLabels.set(id, label);
  }

  for (const [id, label] of uniqueLabels) {
    if (registered.has(id) || map.hasImage(id)) {
      registered.add(id);
      continue;
    }
    const canvas = drawPillCanvas(label);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      continue;
    }
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    map.addImage(id, imageData, { pixelRatio: PILL_CANVAS_SCALE });
    registered.add(id);
  }
}

interface VenueFeatureProperties {
  id: string;
  title: string;
  priceLabel: string;
  pillIcon: string;
}

function buildVenueGeoJSON(
  markers: ReadonlyArray<OsmMapMarker>,
): FeatureCollection<Point, VenueFeatureProperties> {
  return {
    type: "FeatureCollection",
    features: markers.map((marker) => ({
      type: "Feature",
      id: marker.id,
      geometry: {
        type: "Point",
        coordinates: [marker.lng, marker.lat],
      },
      properties: {
        id: marker.id,
        title: marker.title,
        priceLabel: marker.priceLabel,
        pillIcon: pillImageId(marker.pinLabel || marker.priceLabel),
      },
    })),
  };
}

function addDotLayer(map: MapLibreMap): void {
  if (map.getLayer(DOT_LAYER_ID)) {
    return;
  }
  map.addLayer({
    id: DOT_LAYER_ID,
    type: "circle",
    source: SOURCE_ID,
    paint: {
      "circle-radius": [
        "case",
        [
          "any",
          ["boolean", ["feature-state", "hover"], false],
          ["boolean", ["feature-state", "selected"], false],
        ],
        DOT_RADIUS_HOVER_PX,
        DOT_RADIUS_PX,
      ],
      "circle-radius-transition": { duration: HOVER_TRANSITION_MS, delay: 0 },
      "circle-color": PILL_COLOR,
      "circle-stroke-color": PILL_BORDER_COLOR,
      "circle-stroke-width": 1.5,
      "circle-opacity": 0.95,
    },
  });
}

function addPillLayer(map: MapLibreMap, selectedId: string | null): void {
  if (map.getLayer(PILL_LAYER_ID)) {
    return;
  }
  map.addLayer({
    id: PILL_LAYER_ID,
    type: "symbol",
    source: SOURCE_ID,
    layout: {
      "icon-image": ["get", "pillIcon"],
      "icon-anchor": "bottom",
      "icon-allow-overlap": false,
      "icon-ignore-placement": false,
      "icon-size": [
        "case",
        ["==", ["get", "id"], selectedId ?? ""],
        PILL_SIZE_SELECTED,
        PILL_SIZE_DEFAULT,
      ],
      "symbol-z-order": "viewport-y",
    },
  });
}

function addPillHoverLayer(map: MapLibreMap): void {
  if (map.getLayer(PILL_HOVER_LAYER_ID)) {
    return;
  }
  map.addLayer({
    id: PILL_HOVER_LAYER_ID,
    type: "symbol",
    source: SOURCE_ID,
    layout: {
      "icon-image": ["get", "pillIcon"],
      "icon-anchor": "bottom",
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "icon-size": PILL_SIZE_HOVER,
    },
    paint: {
      "icon-opacity": [
        "case",
        [
          "any",
          ["boolean", ["feature-state", "hover"], false],
          ["boolean", ["feature-state", "selected"], false],
        ],
        1,
        0,
      ],
      "icon-opacity-transition": { duration: HOVER_TRANSITION_MS, delay: 0 },
    },
  });
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function buildPopupCard(marker: OsmMapMarker): HTMLElement {
  const title = escapeHtml(marker.title);
  const subtitle = marker.subtitle ? escapeHtml(marker.subtitle) : "";
  const priceLabel = escapeHtml(marker.priceLabel);

  const mediaHtml = marker.imageUrl
    ? `<img src="${escapeHtml(marker.imageUrl)}" alt="${title}" class="yard-map-popup-media" />`
    : "";

  const linkHtml = marker.href
    ? `<a href="${escapeHtml(marker.href)}" class="secondary-button-pill yard-map-popup-link">View</a>`
    : "";

  const container = document.createElement("div");
  container.className = "yard-map-popup-card";
  container.innerHTML = `
    ${mediaHtml}
    <div class="yard-map-popup-body">
      <strong class="yard-map-popup-title">${title}</strong>
      ${subtitle ? `<p class="yard-map-popup-subtitle">${subtitle}</p>` : ""}
      <div class="yard-map-popup-footer">
        <span class="yard-map-popup-price">${priceLabel}</span>
        ${linkHtml}
      </div>
    </div>
  `;
  return container;
}

export function OsmMap({
  markers,
  selectedId = null,
  hoveredId = null,
  onSelectMarker,
  onBoundsChange,
  flyToPoint = null,
  height = 420,
  initialZoom = 12,
  interactive = true,
}: OsmMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupCtorRef = useRef<typeof MapLibrePopup | null>(null);
  const boundsCtorRef = useRef<typeof MapLibreLngLatBounds | null>(null);
  const popupRef = useRef<MapLibrePopup | null>(null);
  const registeredPillIdsRef = useRef<Set<string>>(new Set());
  const hoveredFeatureIdRef = useRef<string | null>(null);
  const selectedFeatureIdRef = useRef<string | null>(selectedId);

  const markersRef = useRef(markers);
  const onSelectMarkerRef = useRef(onSelectMarker);
  const onBoundsChangeRef = useRef(onBoundsChange);
  const initialCenterRef = useRef(computeCenter(markers));

  useEffect(() => {
    markersRef.current = markers;
  }, [markers]);

  useEffect(() => {
    onSelectMarkerRef.current = onSelectMarker;
  }, [onSelectMarker]);

  useEffect(() => {
    onBoundsChangeRef.current = onBoundsChange;
  }, [onBoundsChange]);

  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let destroyed = false;
    let loaded = false;
    const loadingTimeout = window.setTimeout(() => {
      if (!destroyed && !loaded) {
        setMapFailed(true);
      }
    }, 15_000);
    let map: MapLibreMap | null = null;
    const registeredIds = registeredPillIdsRef.current;

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            map?.resize();
          })
        : null;

    const init = async () => {
      try {
        const mod = await import("maplibre-gl");
        if (destroyed) {
          return;
        }
        mod.setWorkerUrl("/maplibre-gl-worker.mjs");
        popupCtorRef.current = mod.Popup;
        boundsCtorRef.current = mod.LngLatBounds;

        let style: string | StyleSpecification = FALLBACK_STYLE;
        try {
          const res = await fetch("/mapstyle.json");
          if (res.ok) {
            const parsed: unknown = await res.json();
            if (isStyleSpecification(parsed)) {
              style = parsed;
            }
          }
        } catch {
          // Leave fallback style
        }

        if (destroyed) {
          return;
        }

        map = new mod.Map({
          container,
          style,
          center: [initialCenterRef.current.lng, initialCenterRef.current.lat],
          zoom: initialZoom,
          interactive,
          attributionControl: { compact: true },
        });
        mapRef.current = map;
        observer?.observe(container);

        const emitBounds = () => {
          if (!map || !onBoundsChangeRef.current) {
            return;
          }
          const bounds = map.getBounds();
          onBoundsChangeRef.current({
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest(),
          });
        };

        map.on("load", () => {
          loaded = true;
          window.clearTimeout(loadingTimeout);
          if (destroyed || !map) {
            return;
          }

          container
            .querySelector(".maplibregl-ctrl-attrib")
            ?.classList.remove("maplibregl-compact-show");

          const initialMarkers = markersRef.current;
          registerPillImages(map, initialMarkers, registeredIds);
          map.addSource(SOURCE_ID, {
            type: "geojson",
            data: buildVenueGeoJSON(initialMarkers),
            promoteId: "id",
          });

          addDotLayer(map);
          addPillLayer(map, selectedFeatureIdRef.current);
          addPillHoverLayer(map);

          const interactiveLayers = [PILL_LAYER_ID, PILL_HOVER_LAYER_ID, DOT_LAYER_ID];

          const handleSelect = (event: MapMouseEvent) => {
            if (!map) {
              return;
            }
            const features = map.queryRenderedFeatures(event.point, {
              layers: interactiveLayers,
            });
            const feature = features[0];
            const id: unknown = feature?.properties?.id;
            if (typeof id !== "string" || id.length === 0) {
              return;
            }

            const markerItem = markersRef.current.find((m) => m.id === id);
            if (!markerItem) {
              return;
            }

            if (popupRef.current) {
              const old = popupRef.current;
              popupRef.current = null;
              old.remove();
            }

            onSelectMarkerRef.current?.(id);

            const PopupCtor = popupCtorRef.current;
            if (!PopupCtor) {
              return;
            }

            const popup = new PopupCtor({
              closeButton: true,
              closeOnClick: true,
              maxWidth: "260px",
              offset: 24,
              className: "yard-map-popup",
            })
              .setLngLat([markerItem.lng, markerItem.lat])
              .setDOMContent(buildPopupCard(markerItem))
              .addTo(map);
            popupRef.current = popup;

            popup.on("close", () => {
              if (popupRef.current === popup) {
                popupRef.current = null;
                map?.setFeatureState({ source: SOURCE_ID, id }, { hover: false, selected: false });
                if (hoveredFeatureIdRef.current === id) {
                  hoveredFeatureIdRef.current = null;
                }
                selectedFeatureIdRef.current = null;
                onSelectMarkerRef.current?.("");
              }
            });
          };

          const setCursorPointer = () => {
            if (map) {
              map.getCanvas().style.cursor = "pointer";
            }
          };
          const clearCursor = () => {
            if (map) {
              map.getCanvas().style.cursor = "";
            }
          };

          const handleHoverMove = (event: MapLayerMouseEvent) => {
            if (!map) {
              return;
            }
            const feature = event.features?.[0];
            const id: unknown = feature?.properties?.id;
            if (typeof id !== "string" || id.length === 0) {
              return;
            }
            if (hoveredFeatureIdRef.current === id) {
              return;
            }
            if (hoveredFeatureIdRef.current) {
              map.setFeatureState(
                { source: SOURCE_ID, id: hoveredFeatureIdRef.current },
                { hover: false },
              );
            }
            hoveredFeatureIdRef.current = id;
            map.setFeatureState({ source: SOURCE_ID, id }, { hover: true });
          };

          const handleHoverLeave = () => {
            if (!map || !hoveredFeatureIdRef.current) {
              return;
            }
            map.setFeatureState(
              { source: SOURCE_ID, id: hoveredFeatureIdRef.current },
              { hover: false },
            );
            hoveredFeatureIdRef.current = null;
          };

          for (const layerId of interactiveLayers) {
            map.on("click", layerId, handleSelect);
            map.on("mouseenter", layerId, setCursorPointer);
            map.on("mouseleave", layerId, clearCursor);
            map.on("mousemove", layerId, handleHoverMove);
            map.on("mouseleave", layerId, handleHoverLeave);
          }
          map.on("mouseout", handleHoverLeave);

          if (initialMarkers.length > 1) {
            fitToMarkers(map, mod.LngLatBounds, initialMarkers, 0);
          }
          emitBounds();
          setMapReady(true);
        });

        map.on("moveend", emitBounds);
      } catch {
        if (!destroyed) {
          setMapFailed(true);
        }
      }
    };

    void init();

    return () => {
      destroyed = true;
      window.clearTimeout(loadingTimeout);
      observer?.disconnect();
      popupRef.current = null;
      registeredIds.clear();
      map?.remove();
      mapRef.current = null;
    };
  }, [initialZoom, interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }
    const source = map.getSource(SOURCE_ID);
    if (!isGeoJSONSource(source)) {
      return;
    }
    registerPillImages(map, markers, registeredPillIdsRef.current);
    void source.setData(buildVenueGeoJSON(markers));

    const prevSelected = selectedFeatureIdRef.current;
    if (prevSelected && markers.some((m) => m.id === prevSelected)) {
      map.setFeatureState({ source: SOURCE_ID, id: prevSelected }, { selected: true });
    }
  }, [markers, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getSource(SOURCE_ID)) {
      return;
    }

    const prevSelected = selectedFeatureIdRef.current;
    if (prevSelected && prevSelected !== selectedId) {
      map.setFeatureState({ source: SOURCE_ID, id: prevSelected }, { selected: false });
    }
    if (selectedId) {
      map.setFeatureState({ source: SOURCE_ID, id: selectedId }, { selected: true });
    }
    selectedFeatureIdRef.current = selectedId;

    const prevHovered = hoveredFeatureIdRef.current;
    if (prevHovered && prevHovered !== hoveredId) {
      map.setFeatureState({ source: SOURCE_ID, id: prevHovered }, { hover: false });
    }
    if (hoveredId) {
      map.setFeatureState({ source: SOURCE_ID, id: hoveredId }, { hover: true });
    }
    hoveredFeatureIdRef.current = hoveredId;
  }, [selectedId, hoveredId, mapReady]);

  useEffect(() => {
    if (!mapReady || !flyToPoint || !mapRef.current) {
      return;
    }
    mapRef.current.flyTo({
      center: [flyToPoint.lng, flyToPoint.lat],
      zoom: flyToPoint.zoom ?? initialZoom,
    });
  }, [flyToPoint, mapReady, initialZoom]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    if (markers.length > 1 && boundsCtorRef.current) {
      fitToMarkers(map, boundsCtorRef.current, markers);
      return;
    }
    const center = computeCenter(markers);
    map.flyTo({
      center: [center.lng, center.lat],
      zoom: initialZoom,
    });
  };

  return (
    <div className="osm-map-container" style={{ height }}>
      <div
        ref={containerRef}
        className="osm-map-viewport"
        data-interactive={interactive}
        style={{ height }}
      >
        {mapFailed ? (
          <>
            <div
              style={{
                height: "100%",
                display: "grid",
                placeItems: "center",
                padding: "16px",
                textAlign: "center",
                color: "#5c605d",
                fontSize: "0.875rem",
              }}
            >
              Map unavailable. You can keep browsing results and open a listing for its location.
            </div>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="osm-map-attribution"
            >
              © OpenStreetMap contributors
            </a>
          </>
        ) : null}
      </div>

      {!mapReady && !mapFailed ? (
        <div className="osm-map-loading" role="status">
          Loading map…
        </div>
      ) : null}
      {interactive && !mapFailed ? (
        <div className="osm-map-controls" role="group" aria-label="Map controls">
          <button
            type="button"
            className="osm-map-control-btn"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="osm-map-control-btn"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="osm-map-control-btn"
            onClick={handleRecenter}
            aria-label="Recenter map"
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
