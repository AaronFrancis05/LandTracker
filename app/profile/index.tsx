import { router } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";

import { PhotoChooser } from "@/components/PhotoChooser";
import { Loading } from "@/components/Skeleton";
import { Email, ErrorNote, ErrorState, Facts, Group, Hint, LargeText, Row, Screen } from "@/components/ui";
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
        <Screen back title={t("profile.title")}>
            {me ? <Details me={me} email={user?.email ?? ""} /> : failed ? <ErrorState offline onRetry={retry} /> : <Loading shape="page" />}
        </Screen>
    );
}

function Details({ me, email }: { me: Me; email: string }) {
    const files = useStore().files().length;
    const { busy, error, run } = useAction();
    return (
        <>
            <View className="items-center gap-5 pb-2 pt-3">
                <PhotoChooser name={me.name} busy={busy} run={run} />
                <View className="max-w-full items-center gap-1">
                    {me.name ? (
                        <LargeText numberOfLines={3} size="2xl" most={1.3} accessibilityRole="header" className="text-center font-bold text-foreground">
                            {me.name}
                        </LargeText>
                    ) : null}
                    <Email center>{email}</Email>
                </View>
            </View>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <Group>
                <Row icon="user" label={t("profile.name")} detail={me.name ?? t("profile.add")} onPress={() => edit("name")} />
                <Row icon="phone" label={t("profile.phone")} detail={me.phone ? formatPhone(me.phone) : t("profile.add")} onPress={() => edit("phone")} />
                <Row icon="map" label={t("profile.files")} detail={t(files === 1 ? "profile.oneFile" : "profile.fileCount", { count: files })} onPress={() => router.navigate("/")} />
            </Group>
            <Hint icon="lock">{t(me.reviewer ? "profile.whoSeesReviewer" : "profile.whoSees")}</Hint>
            <Facts
                items={[
                    { label: t("profile.with"), value: me.ways.map((way) => t(signInNames[way])).join(", ") },
                    ...(me.since ? [{ label: t("profile.since"), value: formatDate(me.since) }] : []),
                ]}
            />
        </>
    );
}
