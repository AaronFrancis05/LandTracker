import { colors } from "@/constants/theme";
import { t } from "@/i18n";

import type { ReportView } from "./build";

export const escapeHtml = (text: string) =>
    text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const list = (items: string[]) => items.map((item) => `<p>${escapeHtml(item)}</p>`).join("");

/** The page that becomes the PDF. Everything a user typed is escaped. */
export function reportHtml(view: ReportView): string {
    const resultColor = view.resultLook === "stop" ? colors.destructive : view.resultLook === "complete" ? colors.success : colors.warning;
    const sections = view.sections
        .map(
            (section) => `<h2>${escapeHtml(section.title)} (${section.items.length})</h2>
${section.items.map((item) => `<div class="item"><b>${escapeHtml(item.name)}</b>${list(item.lines)}</div>`).join("")}`,
        )
        .join("");
    return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(view.title)}</title><style>
@page { margin: 18mm }
body { font: 11pt/1.45 sans-serif; color: ${colors.foreground} }
h1 { font-size: 18pt; margin: 0 } h2 { font-size: 13pt; margin: 16pt 0 6pt }
p { margin: 2pt 0 } td { padding: 2pt 12pt 2pt 0; vertical-align: top }
.result { border: 2pt solid ${resultColor}; padding: 10pt; margin: 12pt 0 } .result b { font-size: 14pt; color: ${resultColor} }
.item { border-bottom: 1pt solid #ddd; padding: 5pt 0; page-break-inside: avoid }
</style></head><body>
<p>${escapeHtml(t("app.name"))} · ${escapeHtml(t("report.title"))} · ${escapeHtml(view.madeOn)}</p>
<h1>${escapeHtml(view.title)}</h1>
<div class="result"><b>${escapeHtml(view.resultTitle)}</b>${list([...new Set([view.resultBody, view.notice])])}</div>
<table>${view.facts.map((fact) => `<tr><td>${escapeHtml(fact.label)}</td><td><b>${escapeHtml(fact.value)}</b></td></tr>`).join("")}</table>
${sections}
${view.people.length ? `<h2>${escapeHtml(t("report.people"))}</h2>${list(view.people)}` : ""}
<p style="margin-top:16pt">${escapeHtml(view.who)}</p>
</body></html>`;
}
