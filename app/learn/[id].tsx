import { useLocalSearchParams } from "expo-router";
import { Linking, View } from "react-native";

import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Body, Button, ErrorState, Heading, Screen } from "@/components/ui";
import { guideById } from "@/content/guides";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

export default function Guide() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const guide = guideById.get(id);
    if (!guide || !isVisible(guide)) {
        return (
            <Screen back>
                <ErrorState message={t("common.notFound")} />
            </Screen>
        );
    }
    const text = localized(guide);
    const { link } = guide;
    return (
        <Screen back title={text.title}>
            <DraftNote item={guide} />
            {text.sections.map((section) => (
                <View key={section.heading} className="gap-3">
                    <Heading>{section.heading}</Heading>
                    {section.paragraphs?.map((paragraph) => <Body key={paragraph}>{paragraph}</Body>)}
                    {section.steps ? <Steps steps={section.steps} /> : null}
                </View>
            ))}
            {link ? <Button icon="open-outline" label={link.label} onPress={() => void Linking.openURL(link.url)} /> : null}
            <Sources item={guide} />
        </Screen>
    );
}
