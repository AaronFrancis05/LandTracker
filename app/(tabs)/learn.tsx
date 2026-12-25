import { router } from "expo-router";

import { GuideList, visibleGuides } from "@/components/GuideList";
import { Body, EmptyState, Group, Row, Screen, Section } from "@/components/ui";
import { t } from "@/i18n";
import { useApp } from "@/lib/session/AppProvider";

export default function Learn() {
    const { features } = useApp();
    return (
        <Screen title={t("learn.title")}>
            <Body muted>{t("learn.intro")}</Body>
            {visibleGuides().length === 0 ? (
                <EmptyState icon="book-open" title={t("learn.none")} />
            ) : (
                <GuideList />
            )}
            <Section title={t("learn.more")}>
                <Group>
                    <Row icon="file-text" label={t("sample.title")} detail={t("learn.exampleHelp")} onPress={() => router.push("/sample")} />
                    {features.growth_enabled ? <Row icon="trend-up" label={t("growth.title")} detail={t("growth.row")} onPress={() => router.push("/growth")} /> : null}
                </Group>
            </Section>
        </Screen>
    );
}
