import { router } from "expo-router";

import { EmptyState, Group, Icon, Row, Screen } from "@/components/ui";
import { guides } from "@/content/guides";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";
import { useApp } from "@/lib/session/AppProvider";

export default function Learn() {
    const { features } = useApp();
    const visible = guides.filter(isVisible);
    return (
        <Screen title={t("learn.title")}>
            {features.growth_enabled ? (
                <Group>
                    <Row icon="trending-up" label={t("growth.title")} detail={t("growth.row")} onPress={() => router.push("/growth")} />
                </Group>
            ) : null}
            {visible.length === 0 ? (
                <EmptyState title={t("learn.none")}>
                    <Icon name="book-outline" size={40} color="mutedForeground" />
                </EmptyState>
            ) : (
                <Group>
                    {visible.map((guide) => (
                        <Row
                            key={guide.id}
                            label={localized(guide).title}
                            detail={localized(guide).summary}
                            onPress={() => router.push({ pathname: "/learn/[id]", params: { id: guide.id } })}
                        />
                    ))}
                </Group>
            )}
        </Screen>
    );
}
