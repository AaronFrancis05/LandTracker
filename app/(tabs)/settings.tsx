import { router } from "expo-router";
import { useCallback } from "react";
import { Text, View } from "react-native";

import { ConsentPoints } from "@/components/ConsentPoints";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Body, Card, Choices, Disclosure, ErrorState, Group, RoundIcon, Row, Screen, Section } from "@/components/ui";
import { languages, t } from "@/i18n";
import { confirm } from "@/lib/confirm";
import { exportMyData } from "@/lib/exportData";
import { shareText } from "@/lib/files";
import { today } from "@/lib/format";
import { myProfile } from "@/lib/market/api";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

export default function Settings() {
    const { user, hasConsent, language, setLanguage, signOut, deleteAccount, withdrawConsent, syncNow, features } = useApp();
    const userId = user?.id;
    const showReviews = features.marketplace_enabled && Boolean(userId);
    const { data: profile } = useLoad(useCallback(async () => (showReviews && userId ? myProfile(userId) : null), [showReviews, userId]));
    const store = useStore();
    const { busy, error, run } = useAction();

    const askSignOut = async () => {
        await syncNow();
        const unsaved = store.outbox().size;
        const message = unsaved > 0 ? t("settings.signOutUnsaved", { count: unsaved }) : t("settings.signOutConfirm");
        if (await confirm(message, t("settings.signOut"))) await signOut();
    };

    const download = async () => {
        const json = JSON.stringify(await exportMyData(), null, 2);
        await shareText(`ttaka-${today()}.json`, json, "application/json");
    };
    const askWithdraw = async () => {
        if (await confirm(t("settings.withdrawConfirm"), t("settings.withdraw"))) await withdrawConsent();
    };
    const askDelete = async () => {
        if (await confirm(t("settings.deleteConfirm"), t("settings.delete"))) await deleteAccount();
    };

    return (
        <Screen tab title={t("settings.title")} action={<SyncSign />}>
            <View className="gap-4">
                <View className="flex-row items-center gap-4 rounded-panel bg-primary p-5">
                    <RoundIcon large icon="user" />
                    <Text className="min-w-0 flex-1 text-base font-sans-semibold text-on-primary">{user?.email ?? ""}</Text>
                </View>
                <SyncProblem />
            </View>

            {languages.length > 1 ? (
                <Section title={t("settings.language")}>
                    <Choices value={language} onChange={(next) => void setLanguage(next)} options={languages.map(({ id, name }) => ({ value: id, label: name }))} />
                </Section>
            ) : null}

            <Section title={t("settings.data")}>
                <Group>
                    <Disclosure icon="lock-simple" title={t("settings.privacy")}>
                        <ConsentPoints />
                    </Disclosure>
                    <Row icon="download-simple" label={t("settings.download")} disabled={busy} onPress={() => void run(download)} />
                    {hasConsent ? <Row icon="prohibit" label={t("settings.withdraw")} disabled={busy} onPress={() => void run(askWithdraw)} /> : null}
                </Group>
            </Section>
            <Section title={t("settings.account")}>
                <Group>
                    {profile?.role === "reviewer" ? <Row icon="clipboard-text" label={t("review.row")} onPress={() => router.push("/review")} /> : null}
                    <Row icon="sign-out" label={t("settings.signOut")} disabled={busy} onPress={() => void run(askSignOut)} />
                    <Row danger icon="trash" label={t("settings.delete")} disabled={busy} onPress={() => void run(askDelete)} />
                </Group>
            </Section>
            <Section title={t("about.title")}>
                <Card>
                    <Body>{t("about.notGovernment")}</Body>
                </Card>
            </Section>
            {error ? <ErrorState message={t("common.offline")} /> : null}
        </Screen>
    );
}
