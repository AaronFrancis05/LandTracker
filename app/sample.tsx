import { router } from "expo-router";

import { CheckRows, inOrder } from "@/components/CheckList";
import { CheckProgress, resultOf, ResultNotice } from "@/components/LandResult";
import { Photo } from "@/components/Photo";
import { Button, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { summarize } from "@/lib/landFile";
import { useApp } from "@/lib/session/AppProvider";

const DONE = ["seller_identity", "authority_to_sell", "registry_search", "family_consent", "site_visit", "plot_size"];

/** Sarah's kibanja from the handover: everything looks fine except the landlord's consent. Open to people without an account. */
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
    const words = resultOf(summary);
    return (
        <Screen
            back
            photo={<Photo name="banana" height={214} />}
            title={t("sample.title")}
            lead={t("sample.note")}
            footer={<Button label={t(user ? "sample.start" : "signIn.create")} onPress={() => (user ? router.push("/file/new") : router.push({ pathname: "/sign-in", params: { start: "new" } }))} />}
        >
            <ResultNotice words={{ ...words, body: t("sample.found") }} />
            <CheckProgress words={words} />
            <Section title={t("result.all")}>
                <CheckRows lines={inOrder(summary.lines)} />
            </Section>
        </Screen>
    );
}
