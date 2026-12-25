import { router } from "expo-router";

import { CheckList } from "@/components/CheckList";
import { LandResult } from "@/components/LandResult";
import { Body, Button, Notice, Screen } from "@/components/ui";
import { isReviewed } from "@/content/types";
import { t } from "@/i18n";
import { isVisible } from "@/lib/content";
import { describeLand, summarize } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";

const DONE = ["seller_identity", "authority_to_sell", "registry_search", "family_consent", "site_visit", "plot_size"];

/** Sarah's kibanja from the handover: everything looks fine except the landlord's consent. */
export default function Sample() {
    const { user } = useApp();
    const summary = summarize(
        { tenure: "mailo", interest: "kibanja" },
        [
            ...DONE.map((check_id) => ({ check_id, status: "ok" as const, reason: null })),
            { check_id: "landlord_consent", status: "problem" as const, reason: null },
        ],
        new Set(DONE.slice(1)),
    );
    return (
        <Screen
            back
            title={t("sample.title")}
            footer={<Button label={t("land.start")} onPress={() => router.push(user ? "/file/new" : "/sign-in")} />}
        >
            <Notice>{t("sample.note")}</Notice>
            <Body muted>{describeLand({ tenure: "mailo", interest: "kibanja" })}</Body>
            <LandResult summary={summary} />
            {summary.lines.some((line) => isVisible(line.check) && !isReviewed(line.check)) ? <Notice tone="warning">{t("file.draftNote")}</Notice> : null}
            <CheckList lines={summary.lines} />
        </Screen>
    );
}
