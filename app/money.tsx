import { View } from "react-native";

import { DraftNote, Steps } from "@/components/Sources";
import { Body, Hint, Icon, Notice, Screen, Section } from "@/components/ui";
import { money } from "@/content/money";
import { localized, t } from "@/i18n";
import { isVisible } from "@/lib/content";

/** Somebody asks for money, or it was already sent. */
export default function Money() {
    const { never, already } = localized(money);
    return (
        <Screen back title={t("money.title")}>
            <Notice tone="stop" title={t("money.stop")}>
                {t("money.hurry")}
            </Notice>
            {isVisible(money) ? (
                <>
                    <Section title={t("money.never")}>
                        <View className="gap-3">
                            {never.map((who) => (
                                <View key={who} className="flex-row gap-3">
                                    <View className="pt-0.5">
                                        <Icon name="x" color="mutedForeground" size={22} />
                                    </View>
                                    <View className="flex-1">
                                        <Body>{who}</Body>
                                    </View>
                                </View>
                            ))}
                        </View>
                    </Section>
                    <Section title={t("money.already")}>
                        <Steps steps={already} />
                    </Section>
                    <DraftNote item={money} />
                </>
            ) : null}
            <Hint icon="scale">{t("money.outside")}</Hint>
        </Screen>
    );
}
