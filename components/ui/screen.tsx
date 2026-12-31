import { clsx } from "clsx";
import { router, useFocusEffect, useIsFocused, useScrollToTop } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { Fill } from "@/components/motion";
import { PageLines } from "@/components/PageLines";
import { IconButton, OnPhoto } from "@/components/ui/icon";
import { ErrorNote } from "@/components/ui/state";
import { Title } from "@/components/ui/text";
import { colors, components, motion, spacing } from "@/constants/theme";
import { t } from "@/i18n";

export const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

/** The back button of an Android phone goes one step back too, so nobody loses what they typed. */
export function PhoneBack({ onBack }: { onBack(): void }) {
    const latest = useRef(onBack);
    useEffect(() => {
        latest.current = onBack;
    });
    useFocusEffect(
        useCallback(() => {
            const listener = BackHandler.addEventListener("hardwareBackPress", () => {
                latest.current();
                return true;
            });
            return () => listener.remove();
        }, []),
    );
    return null;
}

/** Keeps the clock and the battery readable on any photo. */
export function PhotoShade() {
    return (
        <>
            {useIsFocused() ? <StatusBar style="light" /> : null}
            <View pointerEvents="none" className="absolute inset-x-0 top-0 h-[100px]" aria-hidden>
                <Svg width="100%" height="100%">
                    <Defs>
                        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={colors.shade} stopOpacity={0.55} />
                            <Stop offset="1" stopColor={colors.shade} stopOpacity={0} />
                        </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill="url(#shade)" />
                </Svg>
            </View>
        </>
    );
}

/** The photo goes up slower than the page, and grows when the page is pulled down. */
export function photoMoves(offset: number) {
    "worklet";
    return offset < 0 ? { transform: [{ translateY: offset / 2 }, { scale: 1 - offset / 300 }] } : { transform: [{ translateY: offset * 0.35 }, { scale: 1 }] };
}

/** How much of the bottom the bar takes. */
export const overTabs = (safeBottom: number) => components.tabBar.height + safeBottom;

/** "Step 2 of 5" and a line for each step. */
function StepLines({ at, total, back }: { at: number; total: number; back: boolean }) {
    return (
        <View className="flex-row gap-1.5 px-5.5 pt-1" aria-hidden importantForAccessibility="no-hide-descendants">
            {Array.from({ length: total }, (_, index) => (
                <View key={index} className="h-[7px] flex-1 overflow-hidden rounded bg-track">
                    {/* The line of this step fills, or the line of the step after it empties. */}
                    <Fill from={index < (back ? at + 1 : at - 1) ? 1 : 0} to={index < at ? 1 : 0} ms={motion.step} />
                </View>
            ))}
        </View>
    );
}

interface ScreenProps {
    children?: ReactNode;
    /** Beside the back button. Large in the page on one of the five main pages, on a photo and in steps. */
    title?: string;
    /** The page shows its title itself, so here it is only for the bar that comes after a photo has gone. */
    ownTitle?: boolean;
    /** One soft line under a large title. */
    lead?: string;
    /** Puts the title large in the page although there is no photo. */
    large?: boolean;
    back?: boolean;
    /** Replaces the usual way back, for example to the step before. */
    onBack?(): void;
    /** One of a few questions in a row. */
    step?: { at: number; total: number; back: boolean };
    /** The main action. Stays at the bottom, where a thumb can reach it. */
    footer?: ReactNode;
    /** A photo from edge to edge at the top. The page lies over its lower edge, and the buttons are on it. */
    photo?: ReactNode;
    /** In place of the title beside the back button, for conversations. */
    header?: ReactNode;
    /** On the right of the bar. */
    action?: ReactNode;
    /** Stays under the bar, for example the parts of a conversation. */
    under?: ReactNode;
    /** One of the five main pages, with the bar under it. */
    tab?: boolean;
    /** The page has one thing to say, so that is in the middle. */
    middle?: boolean;
    /** Height lines behind the page. */
    lines?: "page" | "corner";
    /** For conversations: opens at the newest message and stays there. */
    startAtEnd?: boolean;
    /** Reads again when the page is pulled down. Only for what comes from the internet. */
    onRefresh?(): Promise<unknown>;
    /** Why the last thing did not work, or true to say only that it did not. It stays in view above the button that was pressed. */
    error?: string | boolean | null;
}

export function Screen({ children, title, lead, large = false, ownTitle = false, back = false, onBack, step, footer, photo, header, action, under, tab = false, middle = false, lines, startAtEnd = false, onRefresh, error }: ScreenProps) {
    const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
    // A tap on the open tab goes to the top of its page.
    useScrollToTop(scroll);
    const [pulled, setPulled] = useState(false);
    const refresh = () => {
        setPulled(true);
        void onRefresh?.().finally(() => setPulled(false));
    };
    // With a photo there is no bar until the photo has gone.
    const pageStart = useRef(0);
    const [passed, setPassed] = useState(false);
    const offset = useSharedValue(0);
    const behind = useAnimatedStyle(() => photoMoves(offset.get()));
    // Always a function: on the web a handler that is added after loading is never called.
    const toEnd = () => {
        if (!startAtEnd) return;
        const go = () => scroll.current?.scrollToEnd({ animated: false });
        go();
        // Once more when it is drawn: while the page still slides in, the first one can come too early.
        requestAnimationFrame(go);
    };
    const { top: safeTop, bottom: safeBottom } = useSafeAreaInsets();
    const hasBack = back || Boolean(onBack);
    const inPage = Boolean(photo) || Boolean(step) || large;
    const leave = <IconButton icon="arrow-left" label={t("common.back")} onPress={onBack ?? goBack} />;
    const bar = (
        <View className={clsx("flex-row items-center px-3", step ? "min-h-[50px]" : "min-h-14")}>
            {hasBack ? leave : null}
            {header ?? (
                <Text
                    accessibilityRole={inPage ? undefined : "header"}
                    numberOfLines={photo ? 1 : 2}
                    className={clsx("flex-1 text-foreground", step ? "text-center text-base font-medium" : "text-xl font-bold", !step && (hasBack ? "pl-3.5" : "pl-2.5"))}
                >
                    {step ? t("file.step", { step: step.at, total: step.total }) : inPage && !photo ? "" : title}
                </Text>
            )}
            {action ?? (step ? <View className="w-11" /> : null)}
        </View>
    );
    return (
        <View className="flex-1 bg-background">
            {onBack && Platform.OS === "android" ? <PhoneBack onBack={onBack} /> : null}
            {lines ? <PageLines look={lines} /> : null}
            <SafeAreaView className="flex-1" edges={["left", "right", ...((footer || error) && !tab ? (["bottom"] as const) : []), ...(photo ? [] : (["top"] as const))]}>
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
                    <View className="w-full max-w-page flex-1 self-center">
                        {photo || tab || (!hasBack && !header && !title) ? null : bar}
                        {step ? <StepLines {...step} /> : null}
                        {tab && title ? (
                            <View className="min-h-12 flex-row items-center justify-between gap-3 pl-5.5 pr-3 pt-3.5">
                                <View className="shrink">
                                    <Title size="4xl">{title}</Title>
                                </View>
                                {action ? <View className="flex-row">{action}</View> : null}
                            </View>
                        ) : null}
                        {under ? <View className="px-5.5 pb-1 pt-1.5">{under}</View> : null}
                        <ScrollView
                            ref={scroll}
                            onContentSizeChange={toEnd}
                            onLayout={toEnd}
                            onScroll={({ nativeEvent }) => {
                                offset.set(nativeEvent.contentOffset.y);
                                // The bar comes when the photo has gone, before the page slides under the back button.
                                if (photo) setPassed(nativeEvent.contentOffset.y > pageStart.current - safeTop - spacing[14]);
                            }}
                            scrollEventThrottle={16}
                            refreshControl={onRefresh ? <RefreshControl refreshing={pulled} onRefresh={refresh} colors={[colors.primary]} tintColor={colors.primary} /> : undefined}
                            className="flex-1"
                            contentContainerStyle={{ flexGrow: 1, paddingBottom: (tab && !footer ? overTabs(safeBottom) : !footer && !tab ? safeBottom : 0) + spacing[6] }}
                            keyboardShouldPersistTaps="handled"
                        >
                            {photo ? <Animated.View style={behind}>{photo}</Animated.View> : null}
                            <View
                                onLayout={({ nativeEvent: { layout } }) => (pageStart.current = layout.y)}
                                className={clsx("grow gap-5 px-5.5", photo ? "-mt-5.5 rounded-t-sheet bg-background pt-6" : step ? "pt-5" : tab ? "pt-3" : "pt-2.5", middle && "justify-center")}
                            >
                                {inPage && title && !ownTitle ? (
                                    <Title size={photo ? "2xl" : "3xl"} lead={lead}>
                                        {title}
                                    </Title>
                                ) : lead && !ownTitle ? (
                                    <Text className="text-base font-normal text-muted-foreground">{lead}</Text>
                                ) : null}
                                {children}
                            </View>
                        </ScrollView>
                        {photo && !passed ? (
                            <>
                                <PhotoShade />
                                <OnPhoto value>
                                    <View pointerEvents="box-none" className="absolute inset-x-0 flex-row justify-between px-3.5" style={{ top: safeTop + spacing[1.5] }}>
                                        {hasBack ? leave : <View />}
                                        <View className="flex-row gap-2">{action}</View>
                                    </View>
                                </OnPhoto>
                            </>
                        ) : null}
                        {photo && passed ? (
                            <View className="absolute inset-x-0 top-0 bg-background" style={{ paddingTop: safeTop }}>
                                {bar}
                            </View>
                        ) : null}
                        {footer || error ? (
                            <View className="gap-3 px-5.5 pb-3 pt-3" style={tab ? { marginBottom: overTabs(safeBottom) } : undefined}>
                                {error ? <ErrorNote>{error === true ? undefined : error}</ErrorNote> : null}
                                {footer}
                            </View>
                        ) : null}
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </View>
    );
}
