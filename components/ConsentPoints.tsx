import { View } from "react-native";

import { Body, Disclosure, Group, Hint, Point } from "@/components/ui";
import { consent } from "@/content/consent";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

/** How we use information. closed: a row for each part that opens. open: everything on the page. */
export function ConsentPoints({ look }: { look: "closed" | "open" }) {
    if (!isVisible(consent)) return <Hint icon="clock">{t("consent.hidden")}</Hint>;
    const { parts } = localized(consent);
    return look === "closed" ? (
        <Group>
            {parts.map(({ icon, title, points }) => (
                <Disclosure key={title} icon={icon} title={title}>
                    {points.map((point) => (
                        <Body key={point}>{point}</Body>
                    ))}
                </Disclosure>
            ))}
        </Group>
    ) : (
        <View className="gap-6">
            {parts.map(({ icon, title, points }) => (
                <Point key={title} icon={icon} title={title}>
                    {points.join("\n\n")}
                </Point>
            ))}
        </View>
    );
}
