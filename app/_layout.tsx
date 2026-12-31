import "../global.css";
import { Redirect, SplashScreen, Stack, usePathname, type ErrorBoundaryProps } from "expo-router";
import { useFonts } from "expo-font";
import { setOptions } from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Opening } from "@/components/Opening";
import { ErrorState, Screen } from "@/components/ui";
import { accountPages, signedOutPages } from "@/constants/routes";
import { colors, logoColors } from "@/constants/theme";
import { useNoticeTaps } from "@/lib/notify/useNotices";
import { AppProvider, useApp } from "@/lib/session/AppProvider";
import { useWaitingLink } from "@/lib/session/waitingLink";

SplashScreen.preventAutoHideAsync().catch(() => undefined);
// Short, so it is gone before our own glass starts to move under it.
setOptions({ duration: 100, fade: true });

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
    return (
        <Screen>
            <ErrorState onRetry={() => void retry()} />
        </Screen>
    );
}

/** Pages a signed-in person can still open before agreeing to the consent text. */
const OPEN_PAGES = /^\/(consent|learn|settings|sample|money|privacy|delete-account)(\/|$)|^\/profile(\/(password|edit))?$/;

const COMES_UP: readonly string[] = ["file/new", "filters", "listing/[id]/report"];

function Pages() {
    const { user, hasConsent, language } = useApp();
    const pathname = usePathname();
    const still = useReducedMotion();
    useNoticeTaps();
    useWaitingLink();
    return (
        <>
            <StatusBar style="dark" />
            {/* Nobody uses the app without an account. A page that is not allowed gives way to the first page of the other group. */}
            <Stack key={language} screenOptions={{ headerShown: false, animation: still ? "none" : "slide_from_right", contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Protected guard={Boolean(user)} redirectTo={{ name: "welcome" }}>
                    {accountPages.map((name) => (
                        // A new piece of work or a short side task comes up from the bottom, over what was there.
                        <Stack.Screen key={name} name={name} options={COMES_UP.includes(name) && !still ? { animation: "slide_from_bottom" } : undefined} />
                    ))}
                </Stack.Protected>
                <Stack.Protected guard={!user} redirectTo={{ name: "(tabs)" }}>
                    {signedOutPages.map((name) => (
                        <Stack.Screen key={name} name={name} />
                    ))}
                </Stack.Protected>
            </Stack>
            {user && !hasConsent && !OPEN_PAGES.test(pathname) ? <Redirect href="/consent" /> : null}
        </>
    );
}

export default function RootLayout() {
    const [dataReady, setDataReady] = useState(false);
    const [shown, setShown] = useState(false);
    // The page waits for the letters, so no word changes its shape while somebody reads it. If they do not load, the phone's own are used.
    const [lettersReady, lettersFailed] = useFonts({
        "Archivo-Regular": require("../assets/fonts/Archivo-Regular.ttf"),
        "Archivo-Medium": require("../assets/fonts/Archivo-Medium.ttf"),
        "Archivo-SemiBold": require("../assets/fonts/Archivo-SemiBold.ttf"),
        "Archivo-Bold": require("../assets/fonts/Archivo-Bold.ttf"),
    });
    const onReady = useCallback(() => setDataReady(true), []);
    return (
        <SafeAreaProvider>
            {/* The phone's own splash screen gives way as soon as ours is drawn. */}
            <View className="flex-1" style={{ backgroundColor: logoColors.land }}>
                {lettersReady || lettersFailed ? (
                    <View className="flex-1" onLayout={() => void SplashScreen.hideAsync().catch(() => undefined).finally(() => setShown(true))}>
                        <AppProvider onReady={onReady}><Pages /></AppProvider>
                        <Opening ready={dataReady} shown={shown} />
                    </View>
                ) : null}
            </View>
        </SafeAreaProvider>
    );
}
