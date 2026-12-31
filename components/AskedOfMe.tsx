import { router } from "expo-router";
import { useCallback } from "react";

import { Group, Row, Section } from "@/components/ui";
import { t } from "@/i18n";
import { askedOfMe } from "@/lib/helpers/api";
import { kampalaDay, kampalaTime } from "@/lib/helpers/kampala";
import type { AskedOfMe as Asked } from "@/lib/helpers/types";
import { useApp } from "@/lib/session/AppProvider";
import { useLoad } from "@/lib/useLoad";

/** Undefined when nobody asks anything. Without internet the page works as before, so it says nothing about it. */
export function useAsked(): Asked | undefined {
    const { features } = useApp();
    const on = features.marketplace_enabled;
    const { data } = useLoad(useCallback(async () => (on ? askedOfMe() : null), [on]));
    return data && data.visits.length + data.agrees.length > 0 ? data : undefined;
}

/** Visits to make and sales to agree to, that somebody else asks of this person. */
export const AskedOfMe = ({ asked: { visits, agrees } }: { asked: Asked }) => (
    <Section title={t("asked.title")}>
        <Group>
            {visits.map((visit) => (
                <Row
                    key={visit.id}
                    icon="footprints"
                    label={visit.owner_name ? t("asked.visit", { name: visit.owner_name }) : t("asked.visitPlain")}
                    detail={[visit.area_name, `${kampalaDay(visit.visit_at)}, ${kampalaTime(visit.visit_at)}`].filter(Boolean).join("\n")}
                    onPress={() => router.push({ pathname: "/visit", params: { task: visit.id } })}
                />
            ))}
            {agrees.map((one) => (
                <Row
                    key={one.id}
                    icon="users"
                    label={t("asked.agree")}
                    detail={one.area_name}
                    status={one.answer ? { sign: one.answer === "yes" ? "done" : "stop", text: t(one.answer === "yes" ? "agree.thanksYes" : "agree.thanksNo") } : undefined}
                    onPress={() => router.push({ pathname: "/agree", params: { id: one.id } })}
                />
            ))}
        </Group>
    </Section>
);
