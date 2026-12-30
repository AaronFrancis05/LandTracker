import { useLocalSearchParams } from "expo-router";
import { Linking } from "react-native";

import { guidePhoto } from "@/components/GuideList";
import { Photo } from "@/components/Photo";
import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Body, Button, Card, EmptyState, Screen, Section } from "@/components/ui";
import { guideById } from "@/content/guides";
import { isReviewed } from "@/content/types";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

export default function Guide() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const guide = guideById.get(id);
    if (!guide || !isVisible(guide)) {
        return (
            <Screen back>
                <EmptyState icon="file-text" title={t("common.notFound")} body={t("common.notFoundBody")} />
            </Screen>
        );
    }
    const text = localized(guide);
    const { link } = guide;
    return (
        <Screen back title={text.title} photo={<Photo name={guidePhoto(id)} height={280} />}>
            <Body muted>{text.summary}</Body>
            <DraftNote item={guide} />
            {text.sections.map((section) => (
                <Section key={section.heading} title={section.heading}>
                    {section.paragraphs?.map((paragraph) => <Body key={paragraph}>{paragraph}</Body>)}
                    {section.steps ? <Steps steps={section.steps} /> : null}
                </Section>
            ))}
            {link ? <Button icon="arrow-square-out" label={link.label} onPress={() => void Linking.openURL(link.url)} /> : null}
            {isReviewed(guide) || guide.sources.length > 0 ? (
                <Card>
                    <Sources item={guide} />
                </Card>
            ) : null}
        </Screen>
    );
}
