import { router } from "expo-router";

import { EmptyState, Row, Screen } from "@/components/ui";
import { guides } from "@/content/guides";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

export default function Learn() {
    const visible = guides.filter(isVisible);
    return (
        <Screen title={t("learn.title")}>
            {visible.length === 0 ? <EmptyState icon="book-outline" title={t("learn.none")} /> : null}
            {visible.map((guide) => (
                <Row
                    key={guide.id}
                    icon="book-outline"
                    label={localized(guide).title}
                    detail={localized(guide).summary}
                    onPress={() => router.push({ pathname: "/learn/[id]", params: { id: guide.id } })}
                />
            ))}
        </Screen>
    );
}
