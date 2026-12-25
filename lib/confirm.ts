import { Alert, Platform } from "react-native";

import { t } from "@/i18n";

/** Asks before something that cannot be undone. */
export function confirm(message: string, action: string): Promise<boolean> {
    if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
    return new Promise((resolve) =>
        Alert.alert(
            message,
            undefined,
            [
                { text: t("common.cancel"), style: "cancel", onPress: () => resolve(false) },
                { text: action, style: "destructive", onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
        ),
    );
}
