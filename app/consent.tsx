import { Redirect } from "expo-router";
import { useState } from "react";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Button, Group, Hint, Screen, Small, Toggle } from "@/components/ui";
import { consent } from "@/content/consent";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

export default function Consent() {
    const { user, hasConsent, giveConsent, signOut, features } = useApp();
    const [ticked, setTicked] = useState<string[]>([]);
    const { busy, error, run } = useAction();
    // Someone who has just agreed is asked what they want to do, once.
    if (!user || hasConsent) return <Redirect href={user && features.marketplace_enabled ? "/start" : "/"} />;
    if (!isVisible(consent)) {
        return (
            <Screen title={t("consent.title")} footer={<Button label={t("settings.signOut")} busy={busy} onPress={() => void run(signOut)} />}>
                <ConsentPoints look="closed" />
            </Screen>
        );
    }
    const { agree, age } = localized(consent);
    const all = agree.every((line) => ticked.includes(line));
    return (
        <Screen
            title={t("consent.title")}
            lead={t("consent.lead")}
            error={error && t("common.offline")}
            footer={
                <>
                    <Button label={t("consent.agree")} busy={busy} disabled={!all} onPress={() => void run(giveConsent)} />
                    <Button kind="secondary" label={t("consent.decline")} disabled={busy} onPress={() => void run(signOut)} />
                </>
            }
        >
            {isReviewed(consent) ? null : <Hint>{t("consent.draft")}</Hint>}
            <ConsentPoints look="closed" />
            <Group>
                {agree.map((line) => (
                    <Toggle key={line} label={line} value={ticked.includes(line)} onChange={(on) => setTicked(on ? [...ticked, line] : ticked.filter((other) => other !== line))} />
                ))}
            </Group>
            <Small>{all ? age : `${age} ${t("consent.tickBoth")}`}</Small>
        </Screen>
    );
}
