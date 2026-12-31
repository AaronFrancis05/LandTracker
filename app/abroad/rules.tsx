import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { DraftNote, Sources } from "@/components/Sources";
import { Button, Card, Heading, Hint, Icon, Screen } from "@/components/ui";
import { buying } from "@/content/abroad";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

const Line = ({ may, children }: { may: boolean; children: string }) => (
    <View className="flex-row items-center gap-3">
        <Icon name={may ? "check" : "x"} color={may ? "primary" : "mutedForeground"} size={22} />
        <Text className="flex-1 text-base font-normal text-foreground">{children}</Text>
    </View>
);

/** Who may buy what. The words are in content/abroad.ts, with their sources. */
export default function AbroadRules() {
    const { citizen } = useLocalSearchParams<{ citizen?: string }>();
    const text = localized(buying);
    const lists = [
        { id: "yes", title: t("abroad.ifCitizen"), may: text.citizen, not: [] as string[] },
        { id: "no", title: t("abroad.ifNot"), may: text.other, not: text.otherNot },
    ];
    // Their own answer comes first.
    if (citizen === "no") lists.reverse();
    return (
        <Screen
            back
            large
            title={t("abroad.rules")}
            footer={
                <>
                    <Button label={t("abroad.team")} onPress={() => router.dismissTo("/abroad")} />
                    <Button kind="secondary" label={t("abroad.findAdvocate")} onPress={() => router.push({ pathname: "/helpers/[kind]", params: { kind: "advocate", abroad: "1" } })} />
                </>
            }
        >
            {isVisible(buying) ? (
                <>
                    {lists.map(({ id, title, may, not }) => (
                        <Card key={id}>
                            <Heading>{title}</Heading>
                            {may.map((line) => (
                                <Line key={line} may>
                                    {line}
                                </Line>
                            ))}
                            {not.map((line) => (
                                <Line key={line} may={false}>
                                    {line}
                                </Line>
                            ))}
                        </Card>
                    ))}
                    <Hint icon="id-card">{text.twoPassports}</Hint>
                    <DraftNote item={buying} />
                    <Sources item={buying} />
                </>
            ) : (
                <Hint icon="scale">{t("learn.none")}</Hint>
            )}
        </Screen>
    );
}
