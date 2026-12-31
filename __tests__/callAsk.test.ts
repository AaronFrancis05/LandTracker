import { AppState, PermissionsAndroid, Platform } from "react-native";

import { askFor } from "@/lib/video/ask";

const { CAMERA, RECORD_AUDIO } = PermissionsAndroid.PERMISSIONS;

describe("asking for the camera before a video call", () => {
    let front: (now: "active" | "background") => void;
    const remove = jest.fn();
    beforeEach(() => {
        jest.useFakeTimers();
        remove.mockClear();
        jest.replaceProperty(Platform, "OS", "android");
        jest.spyOn(AppState, "addEventListener").mockImplementation((_, tell) => {
            front = tell as typeof front;
            return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
        });
    });
    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
    });
    const answer = (camera: string, mic: string) =>
        jest.spyOn(PermissionsAndroid, "requestMultiple").mockResolvedValue({ [CAMERA]: camera, [RECORD_AUDIO]: mic } as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>);

    it("takes the answer that Android gives", async () => {
        answer("granted", "denied");
        await expect(askFor("helper")).resolves.toEqual({ camera: true, mic: false });
        expect(remove).toHaveBeenCalled();
    });

    it("asks the buyer only for the microphone", async () => {
        const asked = answer("denied", "granted");
        await askFor("owner");
        expect(asked).toHaveBeenCalledWith([RECORD_AUDIO]);
    });

    it("looks for itself when Android never answers", async () => {
        jest.spyOn(PermissionsAndroid, "requestMultiple").mockReturnValue(new Promise(() => undefined));
        jest.spyOn(PermissionsAndroid, "check").mockImplementation((which) => Promise.resolve(which === CAMERA));
        const may = askFor("helper");
        const done = jest.fn();
        void may.then(done);
        front("background");
        await jest.advanceTimersByTimeAsync(60_000);
        // The question is still open, so it waits.
        expect(done).not.toHaveBeenCalled();
        front("active");
        await jest.advanceTimersByTimeAsync(2000);
        await expect(may).resolves.toEqual({ camera: true, mic: false });
        expect(remove).toHaveBeenCalled();
    });

    it("does not hold up the call when asking fails", async () => {
        jest.spyOn(PermissionsAndroid, "requestMultiple").mockRejectedValue(new Error("no window"));
        await expect(askFor("helper")).resolves.toEqual({ camera: false, mic: false });
    });
});
