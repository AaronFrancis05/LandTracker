import type { Sign } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/lib/format";
import type { RequestRow } from "@/lib/helpers/types";

export function requestStatus(request: RequestRow): { sign: Sign; text: string } {
    const name = request.chosen_name ?? "";
    if (request.status === "done") return request.outcome === "problem" ? { sign: "stop", text: t("req.problem") } : { sign: "done", text: t("req.statusDone", { name }) };
    if (request.status === "booked") return { sign: "attention", text: request.visit_at ? t("req.statusBooked", { name, date: formatDate(request.visit_at) }) : name };
    if (request.status === "cancelled") return { sign: "todo", text: t("req.cancelled") };
    return { sign: "attention", text: t("req.statusOpen", { answers: request.answers, asked: request.asked }) };
}
