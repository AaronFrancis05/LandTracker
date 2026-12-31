import { colors } from "@/constants/theme";
import { t } from "@/i18n";

/** One area on the map. Always an area, never a point: the app does not show exact places on a public map. */
export interface MapArea {
    id: string;
    /** South, west, north, east. */
    bounds: [number, number, number, number];
    label: string;
    color: keyof typeof colors;
    /** 0 to 1. */
    fill?: number;
    /** Width of the edge. */
    line?: number;
    /** A circle in place of a square. */
    round?: boolean;
    /** A price to press. Its circle shows only while it is the chosen one. */
    sign?: string;
}

const SCRIPT = `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H" crossorigin="anonymous">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH" crossorigin="anonymous"></script>`;

/** Kampala and around, for when there is nothing to show. */
const HOME: MapArea["bounds"] = [0.05, 32.35, 0.6, 32.95];

/** A small web page with the map, used inside the app and on the web. Seller text is only ever set as text, never as HTML. */
export function mapHtml(areas: readonly MapArea[], { moves = true, top = 0, bottom = 0, chosen }: { moves?: boolean; /** The sign that is chosen when the map opens. */ chosen?: string; /** How much of the map the page covers with other things. */ top?: number; bottom?: number } = {}): string {
    const data = areas.map(({ id, bounds, label, color, fill = 0.35, line = 1.5, round = false, sign }) => ({ id, bounds, label, color: colors[color], fill, line, round, sign }));
    const json = JSON.stringify({ areas: data, home: HOME, chosen }).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${SCRIPT}
<style>html,body,#map{height:100%;margin:0;background:${colors.background}}body{font:16px sans-serif}.leaflet-control-zoom a{width:44px!important;height:44px!important;line-height:44px!important;color:${colors.primary}!important}.leaflet-tile-pane{filter:saturate(.55)}.leaflet-bar{border:0!important;border-radius:22px;overflow:hidden;box-shadow:none!important}.leaflet-top{top:${top}px}.leaflet-left .leaflet-control{margin-left:16px}.leaflet-bottom{bottom:${bottom}px}.sign{width:auto!important;height:auto!important;margin:0!important;background:none;border:0}.sign span{display:inline-block;transform:translate(-50%,-50%);white-space:nowrap;padding:6px 12px;border:2px solid ${colors.paper};border-radius:13px;background:${colors.paper};color:${colors.foreground};font:700 16px/22px sans-serif;box-shadow:0 2px 8px rgba(20,32,26,.28)}.sign.on span{padding:8px 15px;background:${colors.primary};color:${colors.onPrimary};font-size:18px}#none{position:absolute;left:0;right:0;top:${top}px;z-index:900;margin:0;padding:16px 16px 16px 72px;pointer-events:none;color:${colors.foreground}}</style></head>
<body><div id="map"></div><p id="none" role="status" hidden></p><script>
const send = (id) => (window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(id) : parent.postMessage({ landtrackerArea: id }, "*"));
const none = document.getElementById("none");
none.textContent = ${JSON.stringify(t("map.failed")).replace(/</g, "\\u003c")};
if (!window.L) {
  none.style.paddingLeft = "16px";
  none.hidden = false;
} else {
  let seen = false;
  const { areas, home, chosen } = ${json};
  const map = L.map("map", { attributionControl: true, scrollWheelZoom: false, dragging: ${moves}, preferCanvas: areas.length > 200 });
  map.attributionControl.setPrefix(false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 15, attribution: "&copy; OpenStreetMap contributors" })
    // Without the pictures of the map there are only squares on an empty ground, so say what is wrong.
    .on("tileerror", () => (none.hidden = seen)).on("tileload", () => (none.hidden = seen = true)).addTo(map);
  const box = (b) => [[b[0], b[1]], [b[2], b[3]]];
  let all = null;
  let open = null;
  let first = null;
  for (const area of areas) {
    const edge = L.latLngBounds(box(area.bounds));
    all = all ? all.extend(edge) : L.latLngBounds(edge.getSouthWest(), edge.getNorthEast());
    const look = { color: area.color, weight: area.line, fillOpacity: area.fill };
    // The circle goes around the whole square, so the land is always inside it.
    const shape = area.round ? L.circle(edge.getCenter(), { ...look, radius: edge.getCenter().distanceTo(edge.getNorthEast()) }) : L.rectangle(edge, look);
    if (area.sign) {
      const price = document.createElement("span");
      price.textContent = area.sign;
      const sign = L.marker(edge.getCenter(), { icon: L.divIcon({ className: "sign", html: price }), title: area.label, alt: area.label, keyboard: true }).addTo(map);
      const choose = () => {
        if (open) open();
        shape.addTo(map);
        sign.getElement().classList.add("on");
        sign.setZIndexOffset(1000);
        open = () => { shape.remove(); sign.getElement().classList.remove("on"); sign.setZIndexOffset(0); };
      };
      sign.on("click", () => { choose(); send(area.id); });
      if (area.id === chosen) first = choose;
      continue;
    }
    shape.addTo(map);
    const label = document.createElement("span");
    label.textContent = area.label;
    shape.bindTooltip(label).on("click", () => send(area.id));
  }
  map.fitBounds(all || box(home), { paddingTopLeft: [24, ${top + 24}], paddingBottomRight: [24, ${bottom + 24}], maxZoom: 13 });
  // A sign is on the page only after the map knows where it is.
  if (first) first();
}
</script></body></html>`;
}

export interface Place {
    latitude: number;
    longitude: number;
}

/** A map to move under a pin that stays in the middle. It says where the pin is only after somebody has moved it. */
export function pinHtml(start: Place | null): string {
    const at = start ? [start.latitude, start.longitude, 16] : [(HOME[0] + HOME[2]) / 2, (HOME[1] + HOME[3]) / 2, 10];
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${SCRIPT}
<style>html,body,#map{height:100%;margin:0;background:${colors.soft}}body{font:16px sans-serif}.leaflet-control-zoom a{width:40px!important;height:40px!important;line-height:40px!important;color:${colors.primary}!important}.leaflet-tile-pane{filter:saturate(.6)}.leaflet-bar{border:0!important;border-radius:20px;overflow:hidden;box-shadow:0 2px 8px rgba(20,32,26,.18)!important}#none{margin:0;padding:16px;color:${colors.foreground}}</style></head>
<body><div id="map"></div><script>
const send = (text) => (window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(text) : parent.postMessage({ ttakaPin: text }, "*"));
const box = document.getElementById("map");
if (!window.L) {
  const none = document.createElement("p");
  none.id = "none";
  none.textContent = ${JSON.stringify(t("map.failed")).replace(/</g, "\\u003c")};
  box.append(none);
} else {
  const map = L.map(box, { zoomControl: false }).setView([${at[0]}, ${at[1]}], ${at[2]});
  L.control.zoom({ position: "bottomright" }).addTo(map);
  map.attributionControl.setPrefix(false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
  let moved = false;
  map.on("dragstart", () => (moved = true)).on("moveend", () => {
    if (!moved) return;
    const { lat, lng } = map.getCenter();
    send(JSON.stringify([lat, lng]));
  });
}
</script></body></html>`;
}

/** What the map says, as a place. Null for anything else. */
export function readPin(message: unknown): Place | null {
    if (typeof message !== "string") return null;
    try {
        const [latitude, longitude] = JSON.parse(message) as unknown[];
        return typeof latitude === "number" && typeof longitude === "number" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
    } catch {
        return null;
    }
}
