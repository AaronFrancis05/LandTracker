import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Button, Hint, Icon, Screen, Section } from "@/components/ui";
import { signing } from "@/content/abroad";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

/** How somebody in Uganda may sign for a buyer. The words are in content/abroad.ts, with their sources. */
export default function SignAbroad() {
    const { land } = useLocalSearchParams<{ land?: string }>();
    const { steps, never } = localized(signing);
    const ask = () => router.push({ pathname: "/helpers/[kind]", params: { kind: "advocate", abroad: "1", ...(land && { land }) } });
    return (
        <Screen back large title={t("sign.title")} lead={t("sign.lead")} footer={<Button label={t("two.askAdvocate")} onPress={ask} />}>
            {isVisible(signing) ? (
                <>
                    <DraftNote item={signing} />
                    <Section title={t("sign.how")}>
                        <Steps steps={steps} />
                    </Section>
                    <Section title={t("sign.never")}>
                        <View className="gap-3">
                            {never.map((line) => (
                                <View key={line} className="flex-row items-center gap-3">
                                    <Icon name="ban" color="mutedForeground" size={22} />
                                    <Text className="flex-1 text-base font-normal text-foreground">{line}</Text>
                                </View>
                            ))}
                        </View>
                    </Section>
                    <Sources item={signing} />
                </>
            ) : (
                <Hint icon="scale">{t("learn.none")}</Hint>
            )}
        </Screen>
    );
}
