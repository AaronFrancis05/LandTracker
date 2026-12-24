import "../global.css";
import { useFonts } from "expo-font";
import { Redirect, SplashScreen, Stack, usePathname, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";

import { ErrorState, Screen } from "@/components/ui";
import { colors } from "@/constants/theme";
import { AppProvider, useApp } from "@/lib/session/AppProvider";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
    return (
        <Screen>
            <ErrorState onRetry={() => void retry()} />
        </Screen>
    );
}

/** Pages a signed-in person can still open before agreeing to the consent text. */
const OPEN_PAGES = /^\/(consent|learn|settings|sample|r)(\/|$)/;

function Pages() {
    const { user, hasConsent, language } = useApp();
    const pathname = usePathname();
    return (
        <>
            <StatusBar style="dark" />
            <Stack key={language} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
            {user && !hasConsent && !OPEN_PAGES.test(pathname) ? <Redirect href="/consent" /> : null}
        </>
    );
}

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        "sans-regular": require("../assets/fonts/PlusJakartaSans-Regular.ttf"),
        "sans-bold": require("../assets/fonts/PlusJakartaSans-Bold.ttf"),
        "sans-medium": require("../assets/fonts/PlusJakartaSans-Medium.ttf"),
        "sans-semibold": require("../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
        "sans-extrabold": require("../assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
        "sans-light": require("../assets/fonts/PlusJakartaSans-Light.ttf"),
    });
    const [dataReady, setDataReady] = useState(false);
    const onReady = useCallback(() => setDataReady(true), []);

    if (dataReady && (fontsLoaded || fontError)) SplashScreen.hideAsync().catch(() => undefined);

    return <AppProvider onReady={onReady}>{fontsLoaded || fontError ? <Pages /> : null}</AppProvider>;
}
