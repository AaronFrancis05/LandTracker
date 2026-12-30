import { Fragment } from "react";
import { View } from "react-native";

import { Body, Notice } from "@/components/ui";
import { consent } from "@/content/consent";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

export function ConsentPoints() {
    if (!isVisible(consent)) return <Notice icon="clock">{t("consent.hidden")}</Notice>;
    return (
        <View className="gap-3">
            {localized(consent).points.map((point, index) => (
                <Fragment key={point}>
                    {index > 0 ? <View className="h-px bg-border" /> : null}
                    <Body>{point}</Body>
                </Fragment>
            ))}
        </View>
    );
}
