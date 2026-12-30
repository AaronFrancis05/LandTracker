import { router } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";

import { PhotoChooser } from "@/components/PhotoChooser";
import { Loading } from "@/components/Skeleton";
import { Email, ErrorNote, ErrorState, Group, LargeText, Row, Screen, Small } from "@/components/ui";
import { t } from "@/i18n";
import { knownMe, readMe, type Me } from "@/lib/account";
import { formatDate, formatPhone } from "@/lib/format";
import { useApp, useStore } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";
import { useLoad } from "@/lib/useLoad";

const signInNames = { email: "profile.withEmail", google: "profile.withGoogle", apple: "profile.withApple" } as const;
const edit = (what: "name" | "phone") => router.push({ pathname: "/profile/edit", params: { what } });

/** Who is signed in, and a line for each thing that can be changed. Changing one is a small page of its own. */
export default function Profile() {
    const { user, store, features } = useApp();
    const userId = user?.id ?? "";
    const { failed, retry } = useLoad(useCallback(() => readMe(store, userId, features.marketplace_enabled), [store, userId, features.marketplace_enabled]));
    const me = knownMe(useStore());
    return (
        <Screen back bar={t("profile.title")}>
            {me ? <Details me={me} email={user?.email ?? ""} /> : failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}
        </Screen>
    );
}

function Details({ me, email }: { me: Me; email: string }) {
    const files = useStore().files().length;
    const { busy, error, run } = useAction();
    return (
        <>
            <View className="items-center gap-4 pb-2">
                <PhotoChooser name={me.name} busy={busy} run={run} />
                <View className="max-w-full items-center gap-1">
                    {me.name ? (
                        <LargeText numberOfLines={3} size="2xl" most={1.3} accessibilityRole="header" className="text-center font-semibold text-foreground">
                            {me.name}
                        </LargeText>
                    ) : null}
                    <Email>{email}</Email>
                </View>
            </View>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <View className="gap-2">
                <Group>
                    <Row icon="user" label={t("profile.name")} value={me.name ?? t("profile.add")} onPress={() => edit("name")} />
                    <Row icon="phone" label={t("profile.phone")} value={me.phone ? formatPhone(me.phone) : t("profile.add")} onPress={() => edit("phone")} />
                </Group>
                <View className="px-4">
                    <Small>{t(me.reviewer ? "profile.whoSeesReviewer" : "profile.whoSees")}</Small>
                </View>
            </View>
            <Group>
                <Row icon="map-trifold" label={t("profile.files")} value={String(files)} onPress={() => router.navigate("/")} />
                <Row icon="lock-simple" label={t("profile.with")} value={me.ways.map((way) => t(signInNames[way])).join(", ")} />
                {me.since ? <Row icon="calendar-blank" label={t("profile.since")} value={formatDate(me.since)} /> : null}
            </Group>
        </>
    );
}
