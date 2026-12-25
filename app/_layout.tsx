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
            <Stack key={language} screenOptions={{ headerShown: false, animation: still ? "none" : "slide_from_right", contentStyle: { backgroundColor: colors.background } }}>
                {/* A new piece of work comes up from the bottom, over what was there. */}
                <Stack.Screen name="file/new" options={{ animation: still ? "none" : "slide_from_bottom" }} />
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
