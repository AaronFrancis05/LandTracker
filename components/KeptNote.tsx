import { View } from "react-native";

import { Hint, TextLink } from "@/components/ui";
import { t } from "@/i18n";

/** Over a form that opens with what was typed last time, so nobody thinks it was saved. */
export const KeptNote = ({ show, onStartAgain }: { show: boolean; onStartAgain(): void }) =>
    show ? (
        <View>
            <Hint icon="pencil">{t("draft.kept")}</Hint>
            <View className="items-start pl-8">
                <TextLink label={t("draft.again")} onPress={onStartAgain} />
            </View>
        </View>
    ) : null;
