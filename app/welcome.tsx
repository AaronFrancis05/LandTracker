import { router } from "expo-router";
import { useWindowDimensions, View } from "react-native";

import { Photo } from "@/components/Photo";
import { Button, Hint, Screen, Title } from "@/components/ui";
import { t } from "@/i18n";
import { useLinkWaits } from "@/lib/session/waitingLink";
import { isBackendConfigured } from "@/lib/supabase";

/** The first thing a new person sees: what Ttaka does, and the way in. */
export default function Welcome() {
    const { height } = useWindowDimensions();
    const linkWaits = useLinkWaits();
    // The photo takes what is left, so the buttons are in view on a short phone too.
    return (
        <Screen photo={<Photo name="grass" at={{ left: "50%", top: "60%" }} height={Math.max(180, Math.min(440, height - 430))} />}>
            <Title size="4xl" lead={t("app.promise")}>
                {t("app.tagline")}
            </Title>
            {linkWaits ? <Hint icon="link">{t("link.signIn")}</Hint> : null}
            <View className="gap-3 pt-2">
                <Button label={t("signIn.create")} onPress={() => router.push({ pathname: "/sign-in", params: { start: "new" } })} />
                <Button kind="secondary" label={t("signIn.title")} onPress={() => router.push("/sign-in")} />
                <Button kind="quiet" after="arrow-right" label={t("welcome.how")} onPress={() => router.push("/sample")} />
            </View>
            {isBackendConfigured ? null : <Hint icon="circle-alert">{t("app.notConfigured")}</Hint>}
        </Screen>
    );
}
