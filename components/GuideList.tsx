import { router } from "expo-router";

import { Group, Row, type IconName } from "@/components/ui";
import { guides } from "@/content/guides";
import { localized } from "@/i18n";
import { isVisible } from "@/lib/content";

const icons: Partial<Record<string, IconName>> = { "land-types": "certificate", "search-letter": "file-magnifying-glass", "visit-safely": "map-pin" };

export const visibleGuides = () => guides.filter(isVisible);

export const GuideList = () => (
    <Group>
        {visibleGuides().map((guide) => (
            <Row
                key={guide.id}
                icon={icons[guide.id] ?? "book-open"}
                label={localized(guide).title}
                detail={localized(guide).summary}
                onPress={() => router.push({ pathname: "/learn/[id]", params: { id: guide.id } })}
            />
        ))}
    </Group>
);
