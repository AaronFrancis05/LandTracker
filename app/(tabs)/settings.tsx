import { router } from "expo-router";

import { ConsentPoints } from "@/components/ConsentPoints";
import { SyncStatus } from "@/components/SyncStatus";
import { Body, Button, Choices, ErrorState, Heading, Screen } from "@/components/ui";
import { languages, t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { exportMyData } from "@/lib/exportData";
import { shareText } from "@/lib/files";
import { today } from "@/lib/format";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

export default function Settings() {
    const { user, hasConsent, language, setLanguage, signOut, deleteAccount, withdrawConsent, syncNow } = useApp();
    const store = useStore();
    const account = useAction();
    const data = useAction();

    const askSignOut = async () => {
        await syncNow();
        const unsaved = store.outbox().size;
        const message = unsaved > 0 ? t("settings.signOutUnsaved", { count: unsaved }) : t("settings.signOutConfirm");
        if (await confirm(message, t("settings.signOut"))) await signOut();
    };

    return (
        <Screen title={t("settings.title")}>
            <Heading>{t("settings.account")}</Heading>
            {user ? (
                <>
                    <Body>{t("settings.signedInAs", { email: user.email ?? "" })}</Body>
                    <SyncStatus />
                    <Button kind="secondary" icon="log-out-outline" busy={account.busy} label={t("settings.signOut")} onPress={() => void account.run(askSignOut)} />
                    {account.error ? <ErrorState /> : null}
                </>
            ) : (
                <Button label={t("land.signIn")} onPress={() => router.push("/sign-in")} />
            )}

            {languages.length > 1 ? (
                <>
                    <Heading>{t("settings.language")}</Heading>
                    <Choices value={language} onChange={(next) => void setLanguage(next)} options={languages.map(({ id, name }) => ({ value: id, label: name }))} />
                </>
            ) : null}

            <Heading>{t("settings.privacy")}</Heading>
            <ConsentPoints />

            {user ? (
                <>
                    <Heading>{t("settings.data")}</Heading>
                    <Button
                        kind="secondary"
                        icon="download-outline"
                        disabled={data.busy}
                        label={t("settings.download")}
                        onPress={() =>
                            void data.run(async () => {
                                const json = JSON.stringify(await exportMyData(), null, 2);
                                await shareText(`landtracker-${today()}.json`, json, "application/json");
                            })
                        }
                    />
                    {hasConsent ? (
                        <Button
                            kind="secondary"
                            disabled={data.busy}
                            label={t("settings.withdraw")}
                            onPress={() =>
                                void data.run(async () => {
                                    if (await confirm(t("settings.withdrawConfirm"), t("settings.withdraw"))) await withdrawConsent();
                                })
                            }
                        />
                    ) : null}
                    <Button
                        kind="danger"
                        icon="trash-outline"
                        disabled={data.busy}
                        label={t("settings.delete")}
                        onPress={() =>
                            void data.run(async () => {
                                if (await confirm(t("settings.deleteConfirm"), t("settings.delete"))) await deleteAccount();
                            })
                        }
                    />
                    {data.error ? <ErrorState message={t("common.offline")} /> : null}
                </>
            ) : null}
        </Screen>
    );
}
