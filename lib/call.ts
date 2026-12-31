import { Linking } from "react-native";

/** Opens the phone with the number in it. The person presses the call button there. */
export const callNumber = (phone: string) => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, "")}`).catch(() => undefined);
