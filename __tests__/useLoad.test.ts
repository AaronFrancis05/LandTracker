import { act, createElement, useEffect, type ReactNode } from "react";

import { useLoad } from "@/lib/useLoad";

jest.mock("expo-router", () => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    return { useFocusEffect: useEffect };
});

// The test setup of React Native has no page to draw on, so this makes one.
const { JSDOM } = jest.requireActual<{ JSDOM: new () => { window: { document: Document } } }>("jsdom");
Object.assign(globalThis, { document: new JSDOM().window.document, IS_REACT_ACT_ENVIRONMENT: true });
const dom = jest.requireActual<{ createRoot(place: Element): { render(what: ReactNode): void } }>("react-dom/client");

let shown: ReturnType<typeof useLoad<string>>;
function Page({ read, everyMs }: { read(): Promise<string>; everyMs?: number }) {
    const now = useLoad(read, everyMs);
    useEffect(() => {
        shown = now;
    });
    return null;
}

describe("useLoad", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const open = (read: () => Promise<string>, everyMs?: number) => act(async () => dom.createRoot(document.createElement("div")).render(createElement(Page, { read, everyMs })));

    it("says so after 10 seconds without an answer, and still shows a late answer", async () => {
        let answer: (text: string) => void = () => undefined;
        const slow = new Promise<string>((resolve) => (answer = resolve));
        await open(() => slow);
        await act(async () => jest.advanceTimersByTime(9_900));
        expect(shown.failed).toBe(false);
        await act(async () => jest.advanceTimersByTime(200));
        expect(shown.failed).toBe(true);
        await act(async () => answer("land"));
        expect(shown).toMatchObject({ data: "land", failed: false });
    });

    it("says so too when the page reads again and again", async () => {
        await open(() => new Promise<string>(() => undefined), 3_000);
        await act(async () => jest.advanceTimersByTime(10_100));
        expect(shown.failed).toBe(true);
    });

    it("does not complain after a quick answer", async () => {
        await open(async () => "land");
        await act(async () => jest.advanceTimersByTime(60_000));
        expect(shown).toMatchObject({ data: "land", failed: false });
    });

    it("shows that it is loading as soon as somebody tries again, and waits 10 seconds more", async () => {
        await open(() => new Promise<string>(() => undefined));
        await act(async () => jest.advanceTimersByTime(10_100));
        await act(async () => shown.retry());
        expect(shown.failed).toBe(false);
        await act(async () => jest.advanceTimersByTime(9_900));
        expect(shown.failed).toBe(false);
        await act(async () => jest.advanceTimersByTime(200));
        expect(shown.failed).toBe(true);
    });
});
