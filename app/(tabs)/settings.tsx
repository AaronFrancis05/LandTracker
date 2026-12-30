import Constants from "expo-constants";
import { openSettings } from "expo-linking";
import { router } from "expo-router";
import { useCallback } from "react";
import { Platform, Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Choices, Email, Group, Icon, LargeText, Row, Screen, Section, Small } from "@/components/ui";
import { languages, t } from "@/i18n";
import { knownMe, readMe, type Me } from "@/lib/account";
import { confirm } from "@/lib/confirm";
import { exportMyData } from "@/lib/exportData";
import { shareText } from "@/lib/files";
import { formatDate, today } from "@/lib/format";
import type { SellerIdNow } from "@/lib/market/sellerId";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

export default function Settings() {
    const { user, store, hasConsent, language, setLanguage, signOut, deleteAccount, withdrawConsent, syncNow, features } = useApp();
    const userId = user?.id;
    const marketplace = features.marketplace_enabled;
    const view = useStore();
    // The answer is kept on the phone, and the page shows that copy. Without internet the page is still complete.
    useLoad(useCallback(async () => (userId ? readMe(store, userId, marketplace) : null), [store, userId, marketplace]));
    const me = knownMe(view);
    const hasPassword = me?.ways.includes("email");
    const { busy, error, run } = useAction();

    const askSignOut = async () => {
        await syncNow();
        const unsaved = view.outbox().size;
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
        <Screen tab title={t("settings.title")} error={error && t("common.offline")} action={<SyncSign />}>
            <View className="gap-4">
                <Group>
                    <ProfileRow me={me} email={user?.email ?? ""} />
                </Group>
                <SyncProblem />
            </View>

            {me && (hasPassword || me.sellerId || me.reviewer) ? (
                <Section title={t("settings.account")}>
                    <Group>
                        {hasPassword ? <Row icon="key" label={t("password.title")} onPress={() => router.push("/profile/password")} /> : null}
                        {me.sellerId ? <Row icon="identification-card" label={t("nationalId.title")} detail={idWords(me.sellerId)} onPress={() => router.push("/profile/id")} /> : null}
                        {me.reviewer ? <Row icon="clipboard-text" label={t("review.row")} onPress={() => router.push("/review")} /> : null}
                    </Group>
                </Section>
            ) : null}

            {languages.length > 1 ? (
                <Section title={t("settings.language")}>
                    <Choices value={language} onChange={(next) => void setLanguage(next)} options={languages.map(({ id, name }) => ({ value: id, label: name }))} />
                </Section>
            ) : null}

            <Section title={t("settings.data")}>
                <Group>
                    <Row icon="lock-simple" label={t("settings.privacy")} onPress={() => router.push("/privacy")} />
                    {Platform.OS === "web" ? null : (
                        <Row icon="device-mobile" label={t("settings.permissions")} detail={t("settings.permissionsHelp")} disabled={busy} onPress={() => void run(openSettings)} />
                    )}
                    <Row acts icon="download-simple" label={t("settings.download")} disabled={busy} onPress={() => void run(download)} />
                    {hasConsent ? <Row acts icon="prohibit" label={t("settings.withdraw")} disabled={busy} onPress={() => void run(askWithdraw)} /> : null}
                </Group>
            </Section>

            <View className="pt-3">
                <Group>
                    <Row acts icon="sign-out" label={t("settings.signOut")} disabled={busy} onPress={() => void run(askSignOut)} />
                    <Row danger icon="trash" label={t("settings.delete")} disabled={busy} onPress={() => void run(askDelete)} />
                </Group>
            </View>

            <View className="gap-1 px-4">
                <Small>{t("settings.version", { version: Constants.expoConfig?.version ?? "" })}</Small>
                <Small>{t("about.notGovernment")}</Small>
            </View>
        </Screen>
    );
}

/** Who is signed in. */
function ProfileRow({ me, email }: { me?: Me; email: string }) {
    return (
        <Pressable accessibilityRole="button" accessibilityHint={t("profile.title")} onPress={() => router.push("/profile")} className="min-h-24 flex-row items-center gap-4 px-4 py-4 active:bg-soft">
            <Avatar name={me?.name ?? null} size={56} />
            <View className="flex-1">
                <LargeText numberOfLines={1} size="lg" most={1.6} className="font-semibold text-foreground">
                    {me?.name ?? t("profile.title")}
                </LargeText>
                <Email>{email}</Email>
                {me && !me.name ? <Text className="text-sm font-medium text-primary">{t("profile.addName")}</Text> : null}
            </View>
            <Icon name="caret-right" color="control" size={18} />
        </Pressable>
    );
}

/** Facts only. Never a word that says the person or the land was approved. */
function idWords(id: SellerIdNow): string {
    if (id.is === "needed") return t("nationalId.rowNeeded");
    if (id.is === "sent") return t("nationalId.rowSent");
    return t(id.is === "seen" ? "nationalId.rowSeen" : "nationalId.rowProblem", { date: formatDate(id.on) });
}
