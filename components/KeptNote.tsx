import { View } from "react-native";

import { Body, Button } from "@/components/ui";
import { t } from "@/i18n";

/** Over a form that opens with what was typed last time, so nobody thinks it was saved. */
export const KeptNote = ({ show, onStartAgain }: { show: boolean; onStartAgain(): void }) =>
    show ? (
        <View className="rounded-panel bg-surface px-4 pb-1 pt-4">
            <Body>{t("draft.kept")}</Body>
            <View className="-ml-5 items-start">
                <Button kind="quiet" label={t("draft.again")} onPress={onStartAgain} />
            </View>
        </View>
    ) : null;
