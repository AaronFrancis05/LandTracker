import Constants from "expo-constants";
import { openSettings } from "expo-linking";
import { router } from "expo-router";
import { useCallback } from "react";
import { Platform, Text, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Press } from "@/components/motion";
import { SyncProblem, SyncSign } from "@/components/SyncStatus";
import { Button, Choices, Email, Group, Hint, Icon, LargeText, Row, Screen, Section, Small, Switch } from "@/components/ui";
import { shadows } from "@/constants/theme";
import { languages, t } from "@/i18n";
import { knownMe, readMe, type Me } from "@/lib/account";
import { confirm } from "@/lib/confirm";
import { downloadMyData } from "@/lib/exportData";
import { formatDate } from "@/lib/format";
import type { SellerIdNow } from "@/lib/market/sellerId";
import { phoneCanBeTold } from "@/lib/notify/phone";
import { usePhoneNotices } from "@/lib/notify/useNotices";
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
    const notices = usePhoneNotices();
    const changeNotices = useAction();

    const askSignOut = async () => {
        await syncNow();
        const unsaved = view.outbox().size;
        const message = unsaved > 0 ? t("settings.signOutUnsaved", { count: unsaved }) : t("settings.signOutConfirm");
        if (await confirm(message, t("settings.signOut"))) await signOut();
    };
    const askWithdraw = async () => {
        if (await confirm(t("settings.withdrawConfirm"), t("settings.withdraw"))) await withdrawConsent();
    };
    const askDelete = async () => {
        if (await confirm(t("settings.deleteConfirm"), t("settings.delete"))) await deleteAccount();
    };

    return (
        <Screen tab title={t("settings.title")} error={error && t("common.offline")} action={<SyncSign />}>
            <ProfileCard me={me} email={user?.email ?? ""} />
            <SyncProblem />

            {features.helpers_enabled ? (
                <Section title={t("settings.help")}>
                    <Group>
                        <Row icon="users" label={t("help.row")} detail={t("help.rowHelp")} onPress={() => router.push("/helpers")} />
                        <Row icon="plane" label={t("abroad.title")} detail={t("abroad.detail")} onPress={() => router.push("/abroad")} />
                        <Row icon="ruler" label={t("work.start")} detail={t("work.startHelp")} onPress={() => router.push("/work")} />
                    </Group>
                </Section>
            ) : null}

            {me && (hasPassword || me.sellerId || me.reviewer) ? (
                <Section title={t("settings.account")}>
                    <Group>
                        {hasPassword ? <Row icon="key" label={t("password.title")} onPress={() => router.push("/profile/password")} /> : null}
                        {me.sellerId ? <Row icon="id-card" label={t("nationalId.title")} detail={idWords(me.sellerId)} onPress={() => router.push("/profile/id")} /> : null}
                        {me.reviewer ? <Row icon="search-check" label={t("review.row")} onPress={() => router.push("/review")} /> : null}
                    </Group>
                </Section>
            ) : null}

            {phoneCanBeTold && features.marketplace_enabled ? (
                <Section title={t("notify.title")}>
                    <Group>
                        <Switch label={t("notify.row")} detail={t("notify.rowHelp")} value={notices.on} onChange={(on) => void changeNotices.run(() => notices.set(on))} />
                    </Group>
                    {changeNotices.error ? <Hint icon="circle-alert">{changeNotices.error}</Hint> : null}
                </Section>
            ) : null}

            {languages.length > 1 ? (
                <Section title={t("settings.language")}>
                    <Choices value={language} onChange={(next) => void setLanguage(next)} options={languages.map(({ id, name }) => ({ value: id, label: name }))} />
                </Section>
            ) : null}

            <Section title={t("settings.data")}>
                <Group>
                    <Row icon="lock" label={t("settings.privacy")} onPress={() => router.push("/privacy")} />
                    {Platform.OS === "web" ? null : <Row icon="smartphone" label={t("settings.permissions")} detail={t("settings.permissionsHelp")} disabled={busy} onPress={() => void run(openSettings)} />}
                    <Row acts icon="download" label={t("settings.download")} disabled={busy} onPress={() => void run(() => downloadMyData(features.helpers_enabled))} />
                    {hasConsent ? <Row acts icon="ban" label={t("settings.withdraw")} disabled={busy} onPress={() => void run(askWithdraw)} /> : null}
                    <Row danger icon="trash" label={t("settings.delete")} disabled={busy} onPress={() => void run(askDelete)} />
                </Group>
            </Section>

            <Button kind="secondary" icon="log-out" label={t("settings.signOut")} disabled={busy} onPress={() => void run(askSignOut)} />

            <View className="gap-1">
                <Small>{t("about.notGovernment")}</Small>
                <Small>{t("settings.version", { version: Constants.expoConfig?.version ?? "" })}</Small>
            </View>
        </Screen>
    );
}

/** Who is signed in. */
const ProfileCard = ({ me, email }: { me?: Me; email: string }) => (
    <Press accessibilityRole="button" accessibilityHint={t("profile.title")} onPress={() => router.push("/profile")} className="flex-row items-center gap-4 rounded-panel border border-border bg-paper p-4 active:bg-soft" style={shadows.card}>
        <Avatar name={me?.name ?? null} size={56} />
        <View className="flex-1 gap-0.5">
            <LargeText numberOfLines={2} size="lg" most={1.6} className="font-bold text-foreground">
                {me?.name ?? t("profile.title")}
            </LargeText>
            <Email>{email}</Email>
            {me && !me.name ? <Text className="text-sm font-semibold text-primary">{t("profile.addName")}</Text> : null}
        </View>
        <Icon name="chevron-right" color="mutedForeground" size={20} />
    </Press>
);

/** Facts only. Never a word that says the person or the land was approved. */
function idWords(id: SellerIdNow): string {
    if (id.is === "needed") return t("nationalId.rowNeeded");
    if (id.is === "sent") return t("nationalId.rowSent");
    return t(id.is === "seen" ? "nationalId.rowSeen" : "nationalId.rowProblem", { date: formatDate(id.on) });
}
