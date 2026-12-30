import { TurboModuleRegistry } from "react-native";

import { t } from "@/i18n";

const mockGoogle = { configure: jest.fn(), hasPlayServices: jest.fn(), signOut: jest.fn(), signIn: jest.fn() };
jest.mock("@react-native-google-signin/google-signin", () => ({ GoogleSignin: mockGoogle }));

const failure = (code: string) => Object.assign(new Error("x"), { code });

/** The client ID is read once, when the file loads. */
async function ask(clientId = "123.apps.googleusercontent.com", built = true) {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = clientId;
    jest.spyOn(TurboModuleRegistry, "get").mockReturnValue(built ? {} : null);
    let page: typeof import("@/lib/session/googleWindow.android") | undefined;
    jest.isolateModules(() => {
        page = jest.requireActual("@/lib/session/googleWindow.android");
    });
    if (!page) throw new Error("not loaded");
    return page.askGoogle();
}

beforeEach(() => {
    jest.resetAllMocks();
    mockGoogle.signIn.mockResolvedValue({ type: "success", data: { idToken: "token" } });
});

it("gives the token of the account that the person chose", async () => {
    expect(await ask()).toEqual({ is: "token", token: "token" });
    expect(mockGoogle.signOut.mock.invocationCallOrder[0]).toBeLessThan(mockGoogle.signIn.mock.invocationCallOrder[0]);
});

it("does nothing when the person closed the window", async () => {
    mockGoogle.signIn.mockResolvedValue({ type: "cancelled", data: null });
    expect(await ask()).toEqual({ is: "closed" });
});

it("leaves it to the web page in Expo Go and without a client ID", async () => {
    expect(await ask(undefined, false)).toEqual({ is: "unavailable" });
    expect(await ask("")).toEqual({ is: "unavailable" });
    expect(mockGoogle.signIn).not.toHaveBeenCalled();
});

it("leaves it to the web page when Google Play or the Android client is missing", async () => {
    mockGoogle.hasPlayServices.mockRejectedValueOnce(failure("PLAY_SERVICES_NOT_AVAILABLE"));
    expect(await ask()).toEqual({ is: "unavailable" });
    mockGoogle.signIn.mockRejectedValueOnce(failure("10"));
    expect(await ask()).toEqual({ is: "unavailable" });
});

it("says so when there is no internet", async () => {
    mockGoogle.signIn.mockRejectedValue(failure("7"));
    await expect(ask()).rejects.toThrow(t("common.offline"));
});
