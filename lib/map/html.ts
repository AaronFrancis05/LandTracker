import { colors } from "@/constants/theme";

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
}

const SCRIPT = `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H" crossorigin="anonymous">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH" crossorigin="anonymous"></script>`;

/** Kampala and around, for when there is nothing to show. */
const HOME: MapArea["bounds"] = [0.05, 32.35, 0.6, 32.95];

/** A small web page with the map, used inside the app and on the web. Seller text is only ever set as text, never as HTML. */
export function mapHtml(areas: readonly MapArea[], { moves = true } = {}): string {
    const data = areas.map(({ id, bounds, label, color, fill = 0.35, line = 1.5 }) => ({ id, bounds, label, color: colors[color], fill, line }));
    const json = JSON.stringify({ areas: data, home: HOME }).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${SCRIPT}
<style>html,body,#map{height:100%;margin:0;background:${colors.background}}body{font:16px sans-serif}.leaflet-control-zoom a{width:44px!important;height:44px!important;line-height:44px!important;color:${colors.primary}!important}.leaflet-tile-pane{filter:saturate(.55)}.leaflet-bar{border:0!important;border-radius:12px;overflow:hidden;box-shadow:none!important}#none{padding:24px;color:${colors.foreground}}</style></head>
<body><div id="map"><p id="none" hidden>The map needs internet.</p></div><script>
const send = (id) => (window.ReactNativeWebView ? window.ReactNativeWebView.postMessage(id) : parent.postMessage({ landtrackerArea: id }, "*"));
if (!window.L) document.getElementById("none").hidden = false;
else {
  const { areas, home } = ${json};
  const map = L.map("map", { attributionControl: true, scrollWheelZoom: false, dragging: ${moves}, preferCanvas: areas.length > 200 });
  map.attributionControl.setPrefix(false);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 15, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
  const box = (b) => [[b[0], b[1]], [b[2], b[3]]];
  let all = null;
  for (const area of areas) {
    const shape = L.rectangle(box(area.bounds), { color: area.color, weight: area.line, fillOpacity: area.fill }).addTo(map);
    const label = document.createElement("span");
    label.textContent = area.label;
    shape.bindTooltip(label).on("click", () => send(area.id));
    all = all ? all.extend(shape.getBounds()) : L.latLngBounds(shape.getBounds());
  }
  map.fitBounds(all || box(home), { padding: [24, 24], maxZoom: 13 });
}
</script></body></html>`;
}
