import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { PhotoCard } from "@/components/PhotoCard";
import { Button, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

const ASKED = "startAsked";

/** Asked once, right after someone made an account. Every answer leads into the same app. */
export default function Start() {
    const { store, features } = useApp();
    const [skip] = useState(() => Boolean(store.meta(ASKED)) || store.files().length > 0);
    useEffect(() => void store.setMeta(ASKED, true), [store]);
    if (skip || !features.marketplace_enabled) return <Redirect href="/" />;
    // The page of the choice opens over the first page of the app, so Back leads there and not to this question.
    const open = (page: "/file/new" | "/sell" | "/abroad" | "/work") => {
        router.replace("/");
        router.push(page);
    };
    return (
        <Screen large title={t("start.title")} lead={t("start.lead")} footer={<Button kind="quiet" label={t("start.look")} onPress={() => router.replace("/find")} />}>
            <View className="gap-3 pt-1.5">
                <PhotoCard photo="grass" label={t("start.check")} detail={t("start.checkHelp")} onPress={() => open("/file/new")} />
                <PhotoCard photo="gate" label={t("land.addSell")} detail={t("land.addSellHelp")} onPress={() => open("/sell")} />
                {features.helpers_enabled ? (
                    <>
                        <PhotoCard photo="panel" label={t("abroad.title")} detail={t("abroad.detail")} onPress={() => open("/abroad")} />
                        <PhotoCard photo="survey" label={t("work.start")} detail={t("work.startHelp")} onPress={() => open("/work")} />
                    </>
                ) : null}
                <PhotoCard photo="learn" label={t("start.learn")} detail={t("start.learnHelp")} onPress={() => router.replace("/learn")} />
            </View>
        </Screen>
    );
}
