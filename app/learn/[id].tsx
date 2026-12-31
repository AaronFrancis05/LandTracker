import { router, useLocalSearchParams } from "expo-router";
import { Linking, Text, View } from "react-native";

import { guidePhoto, readTime, visibleGuides } from "@/components/GuideList";
import { NotFound } from "@/components/NotFound";
import { Photo } from "@/components/Photo";
import { DraftNote, Sources, Steps } from "@/components/Sources";
import { Body, Button, Screen, Section } from "@/components/ui";
import { guideById } from "@/content/guides";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

export default function Guide() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const guide = guideById.get(id);
    if (!guide || !isVisible(guide)) return <NotFound />;
    const text = localized(guide);
    const { link } = guide;
    const all = visibleGuides();
    const next = all[all.indexOf(guide) + 1];
    return (
        <Screen
            back
            title={text.title}
            lead={readTime(guide)}
            photo={<Photo name={guidePhoto(id)} height={266} />}
            footer={next ? <Button after="arrow-right" label={t("learn.next", { title: localized(next).title })} onPress={() => router.replace({ pathname: "/learn/[id]", params: { id: next.id } })} /> : undefined}
        >
            <Text className="text-lg font-normal text-muted-foreground">{text.summary}</Text>
            <DraftNote item={guide} />
            {text.sections.map((section) => (
                <Section key={section.heading} title={section.heading}>
                    {section.paragraphs?.map((paragraph) => <Body key={paragraph}>{paragraph}</Body>)}
                    {section.steps ? <Steps steps={section.steps} /> : null}
                </Section>
            ))}
            {link ? <Button kind="secondary" icon="external-link" label={link.label} onPress={() => void Linking.openURL(link.url)} /> : null}
            <View className="border-t border-border pt-5">
                <Sources item={guide} />
            </View>
        </Screen>
    );
}
