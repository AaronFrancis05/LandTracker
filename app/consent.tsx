import { Redirect } from "expo-router";
import { useState } from "react";

import { ConsentPoints } from "@/components/ConsentPoints";
import { Button, Card, ErrorState, Group, Notice, Screen, Small, Toggle } from "@/components/ui";
import { consent } from "@/content/consent";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { canAgree, isVisible } from "@/lib/content";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

export default function Consent() {
    const { user, hasConsent, giveConsent, signOut } = useApp();
    const [ticked, setTicked] = useState<string[]>([]);
    const { busy, error, run } = useAction();
    if (!user || hasConsent) return <Redirect href="/" />;
    if (!canAgree) {
        return (
            <Screen title={t("consent.title")} footer={<Button label={t("settings.signOut")} busy={busy} onPress={() => void run(signOut)} />}>
                {isVisible(consent) ? (
                    <>
                        <Notice tone="warning">{t("consent.incomplete")}</Notice>
                        {isReviewed(consent) ? null : <Notice tone="warning">{t("consent.draft")}</Notice>}
                        <Card>
                            <ConsentPoints />
                        </Card>
                    </>
                ) : (
                    <ConsentPoints />
                )}
            </Screen>
        );
    }
    const { agree } = localized(consent);
    const all = agree.every((line) => ticked.includes(line));
    return (
        <Screen
            title={t("consent.title")}
            footer={
                <>
                    <Button label={t("consent.agree")} busy={busy} disabled={!all} onPress={() => void run(giveConsent)} />
                    <Button kind="quiet" label={t("consent.decline")} disabled={busy} onPress={() => void run(signOut)} />
                </>
            }
        >
            {error ? <ErrorState message={t("common.offline")} /> : null}
            {isReviewed(consent) ? null : <Notice tone="warning">{t("consent.draft")}</Notice>}
            <Card>
                <ConsentPoints />
            </Card>
            <Group>
                {agree.map((line) => (
                    <Toggle
                        key={line}
                        label={line}
                        value={ticked.includes(line)}
                        onChange={(on) => setTicked(on ? [...ticked, line] : ticked.filter((other) => other !== line))}
                    />
                ))}
            </Group>
            {all ? null : <Small>{t("consent.tickBoth")}</Small>}
        </Screen>
    );
}
