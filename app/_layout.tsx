import "../global.css";
import { useFonts } from "expo-font";
import { Redirect, SplashScreen, Stack, usePathname, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Opening } from "@/components/Opening";
import { ErrorState, Screen } from "@/components/ui";
import { accountPages, signedOutPages } from "@/constants/routes";
import { colors, markColors } from "@/constants/theme";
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
const OPEN_PAGES = /^\/(consent|learn|settings|sample|r|privacy|delete-account)(\/|$)/;

function Pages() {
    const { user, hasConsent, language } = useApp();
    const pathname = usePathname();
    const still = useReducedMotion();
    return (
        <>
            <StatusBar style="dark" />
            {/* Nobody uses the app without an account. A page that is not allowed gives way to the first page of the other group. */}
            <Stack key={language} screenOptions={{ headerShown: false, animation: still ? "none" : "slide_from_right", contentStyle: { backgroundColor: colors.background } }}>
                <Stack.Protected guard={Boolean(user)} redirectTo={{ name: "welcome" }}>
                    {accountPages.map((name) => (
                        // A new piece of work comes up from the bottom, over what was there.
                        <Stack.Screen key={name} name={name} options={name === "file/new" && !still ? { animation: "slide_from_bottom" } : undefined} />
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
    const [fontsLoaded, fontError] = useFonts({
        sans: require("../assets/fonts/Manrope-Regular.ttf"),
        "sans-semibold": require("../assets/fonts/Manrope-SemiBold.ttf"),
        "sans-bold": require("../assets/fonts/Manrope-Bold.ttf"),
        // Large titles, numbers and prices.
        display: require("../assets/fonts/Manrope-Bold.ttf"),
    });
    const [dataReady, setDataReady] = useState(false);
    const onReady = useCallback(() => setDataReady(true), []);
    const hasFonts = fontsLoaded || Boolean(fontError);
    return (
        <SafeAreaProvider>
            {/* The phone's own splash screen gives way as soon as ours is drawn. */}
            <View className="flex-1" style={{ backgroundColor: markColors.deep }} onLayout={() => void SplashScreen.hideAsync().catch(() => undefined)}>
                <AppProvider onReady={onReady}>{hasFonts ? <Pages /> : null}</AppProvider>
                <Opening ready={dataReady && hasFonts} hasFonts={hasFonts} />
            </View>
        </SafeAreaProvider>
    );
}
