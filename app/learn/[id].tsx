import { useLocalSearchParams } from "expo-router";
import { Linking } from "react-native";

import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Body, Button, ErrorState, Screen, Section } from "@/components/ui";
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
            <Body muted>{text.summary}</Body>
            <DraftNote item={guide} />
            {text.sections.map((section) => (
                <Section key={section.heading} title={section.heading}>
                    {section.paragraphs?.map((paragraph) => <Body key={paragraph}>{paragraph}</Body>)}
                    {section.steps ? <Steps steps={section.steps} /> : null}
                </Section>
            ))}
            {link ? <Button icon="arrow-square-out" label={link.label} onPress={() => void Linking.openURL(link.url)} /> : null}
            <Sources item={guide} />
        </Screen>
    );
}
