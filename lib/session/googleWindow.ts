export type GoogleAnswer = { is: "token"; token: string } | { is: "closed" } | { is: "unavailable" };

/** Only Android has Google's own window. See googleWindow.android.ts. */
export const askGoogle = async (): Promise<GoogleAnswer> => ({ is: "unavailable" });
