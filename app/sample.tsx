import { router } from "expo-router";

import { CheckList } from "@/components/CheckList";
import { LandResult, resultOf } from "@/components/LandResult";
import { Button, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { describeLand, summarize } from "@/lib/landFile";

const DONE = ["seller_identity", "authority_to_sell", "registry_search", "family_consent", "site_visit", "plot_size"];

/** Sarah's kibanja from the handover: everything looks fine except the landlord's consent. */
export default function Sample() {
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
            heading={<LandResult name={t("sample.title")} over={`${describeLand({ tenure: "mailo", interest: "kibanja" })}. ${t("sample.note")}`} {...resultOf(summary)} />}
            footer={<Button label={t("land.start")} onPress={() => router.push("/file/new")} />}
        >
            <CheckList lines={summary.lines} />
        </Screen>
    );
}
