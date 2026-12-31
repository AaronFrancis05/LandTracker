import { View } from "react-native";

import { Body, Icon, Section, type IconName } from "@/components/ui";
import { t, type TextKey } from "@/i18n";

const RULES = [
    { icon: "sun", text: "visit.daylight" },
    { icon: "users", text: "visit.together" },
    { icon: "banknote", text: "visit.noCash" },
] as const satisfies { icon: IconName; text: TextKey }[];

/** Three things to remember before going to see land. */
export const VisitRules = () => (
    <Section title={t("visit.before")}>
        {RULES.map(({ icon, text }) => (
            <View key={text} className="flex-row items-center gap-3.5">
                <Icon name={icon} color="primary" />
                <View className="flex-1">
                    <Body>{t(text)}</Body>
                </View>
            </View>
        ))}
    </Section>
);
