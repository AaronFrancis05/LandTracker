import * as Network from "expo-network";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppState } from "react-native";

import { consent as consentText } from "@/content/consent";
import { setLanguage as setTextLanguage, type Language } from "@/i18n";
import { deleteAllLocalCopies } from "@/lib/files";
import { forgetThisPhone } from "@/lib/notify/phone";
import { remote } from "@/lib/remote";
import { deviceStore } from "@/lib/store/deviceStore";
import { LandStore, type LandView } from "@/lib/store/landStore";
import { sync, type SyncOutcome } from "@/lib/store/sync";
import { isBackendConfigured, supabase } from "@/lib/supabase";

export interface User {
    id: string;
    email: string | null;
}

/** Parts of the app that stay hidden until they are switched on in the database (app_settings). */
export interface Features {
    marketplace_enabled: boolean;
    commission_enabled: boolean;
    growth_enabled: boolean;
    /** Surveyors, land companies, advocates and buying from abroad. */
    helpers_enabled: boolean;
    /** Ttaka sends links by text message itself. For version 2. */
    texts_enabled: boolean;
}
const ALL_OFF: Features = { marketplace_enabled: false, commission_enabled: false, growth_enabled: false, helpers_enabled: false, texts_enabled: false };

export type SyncState = "idle" | "saving" | SyncOutcome | "error";

interface AppValue {
    store: LandStore;
    user: User | null;
    hasConsent: boolean;
    language: Language;
    syncState: SyncState;
    features: Features;
    setLanguage(language: Language): Promise<void>;
    giveConsent(): Promise<void>;
    withdrawConsent(): Promise<void>;
    signOut(): Promise<void>;
    deleteAccount(): Promise<void>;
    /** Says how it ended. "idle" when there is nobody to save for. */
    syncNow(): Promise<SyncState>;
}

const AppContext = createContext<AppValue | null>(null);

export function useApp(): AppValue {
    const value = useContext(AppContext);
    if (!value) throw new Error("useApp needs AppProvider");
    return value;
}

/** Redraws the screen whenever the phone's copy changes. */
export function useStore(): LandView {
    const { store } = useApp();
    const read = () => store.view;
    return useSyncExternalStore(store.subscribe, read, read);
}

const SYNC_DELAY_MS = 1200;

export function AppProvider({ children, onReady }: { children: ReactNode; onReady?: () => void }) {
    const [store, setStore] = useState<LandStore | null>(null);
    const [failed, setFailed] = useState<Error | null>(null);
    if (failed) throw failed;

    useEffect(() => {
        LandStore.open(deviceStore)
            .then((opened) => {
                setTextLanguage(opened.meta<Language>("language") ?? "en");
                setStore(opened);
                onReady?.();
            })
            .catch((error: unknown) => setFailed(error instanceof Error ? error : new Error(String(error))));
    }, [onReady]);

    return store ? <Ready store={store}>{children}</Ready> : null;
}

function Ready({ store, children }: { store: LandStore; children: ReactNode }) {
    // The last signed-in user is remembered, because the session cannot be renewed without internet.
    const [user, setUser] = useState<User | null>(() => store.meta<User>("user") ?? null);
    const [hasConsent, setHasConsent] = useState(() => store.meta<string>("consent") === consentText.version);
    const [language, setLanguageState] = useState<Language>(() => store.meta<Language>("language") ?? "en");
    const [syncState, setSyncState] = useState<SyncState>("idle");
    const [features, setFeatures] = useState<Features>(() => ({ ...ALL_OFF, ...store.meta<Partial<Features>>("features") }));
    const running = useRef<Promise<SyncState> | null>(null);

    const forgetUser = useCallback(async () => {
        const keep = store.meta<Language>("language");
        await store.clear();
        await deleteAllLocalCopies();
        if (keep) await store.setMeta("language", keep);
        setUser(null);
        setHasConsent(false);
        setSyncState("idle");
    }, [store]);

    const runSync = useCallback(async (): Promise<SyncState> => {
        const { data } = await supabase.auth.getSession();
        const owner = store.meta<User>("user");
        // Never mix two people's files, and never treat "signed out" as "no files".
        if (!data.session || data.session.user.id !== owner?.id) return "offline";
        setSyncState("saving");
        return sync(store, remote);
    }, [store]);

    const syncNow = useCallback(async () => {
        if (!isBackendConfigured || !store.meta("user") || store.meta("consent") !== consentText.version) return "idle";
        running.current ??= runSync()
            .catch((): SyncState => "error")
            .then((outcome) => {
                setSyncState(outcome);
                running.current = null;
                return outcome;
            });
        return running.current;
    }, [runSync, store]);

    useEffect(() => {
        if (!isBackendConfigured) return;
        const read = async () => {
            const { data } = await supabase.from("app_settings").select("*").maybeSingle<Partial<Features>>();
            if (!data) return;
            // A switch that the database does not know yet is off. Helpers work with listings, so they need the marketplace too.
            const next: Features = {
                marketplace_enabled: data.marketplace_enabled === true,
                commission_enabled: data.commission_enabled === true,
                growth_enabled: data.growth_enabled === true,
                helpers_enabled: data.helpers_enabled === true && data.marketplace_enabled === true,
                texts_enabled: data.texts_enabled === true,
            };
            setFeatures(next);
            await store.setMeta("features", next);
        };
        void read();
        const app = AppState.addEventListener("change", (state) => state === "active" && void read());
        return () => app.remove();
    }, [store]);

    // Follow the session: a new sign-in, or a sign-out the server decided on.
    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            // Supabase asks not to call it again from inside this callback.
            setTimeout(async () => {
                const known = store.meta<User>("user");
                if (event === "SIGNED_OUT" && known) return forgetUser();
                if (!session || session.user.id === known?.id) return;
                if (known) await forgetUser();
                const next = { id: session.user.id, email: session.user.email ?? null };
                await store.setMeta("user", next);
                const consent = await supabase
                    .from("consents")
                    .select("id")
                    .eq("text_version", consentText.version)
                    .is("withdrawn_at", null)
                    .limit(1);
                if (consent.data?.length) {
                    await store.setMeta("consent", consentText.version);
                    setHasConsent(true);
                }
                setUser(next);
            }, 0);
        });
        return () => data.subscription.unsubscribe();
    }, [store, forgetUser]);

    // Save online soon after a change, when the internet returns, and when the app is opened again.
    useEffect(() => {
        if (!user || !hasConsent) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const soon = () => {
            clearTimeout(timer);
            timer = setTimeout(syncNow, SYNC_DELAY_MS);
        };
        soon();
        const stopStore = store.subscribe(() => {
            if ([...store.outbox().values()].some((entry) => !entry.error)) soon();
        });
        const network = Network.addNetworkStateListener((state) => state.isInternetReachable !== false && soon());
        const app = AppState.addEventListener("change", (state) => state === "active" && soon());
        return () => {
            clearTimeout(timer);
            stopStore();
            network.remove();
            app.remove();
        };
    }, [user, hasConsent, store, syncNow]);

    const value = useMemo<AppValue>(
        () => ({
            store,
            user,
            hasConsent,
            language,
            syncState,
            features,
            syncNow,
            async setLanguage(next) {
                await store.setMeta("language", next);
                setTextLanguage(next);
                setLanguageState(next);
                if (user) await supabase.from("profiles").update({ language: next }).eq("id", user.id);
            },
            async giveConsent() {
                if (!user) return;
                const { error } = await supabase.from("consents").insert({ user_id: user.id, text_version: consentText.version });
                if (error) throw new Error(error.message);
                await store.setMeta("consent", consentText.version);
                setHasConsent(true);
            },
            async withdrawConsent() {
                const { error } = await supabase
                    .from("consents")
                    .update({ withdrawn_at: new Date().toISOString() })
                    .is("withdrawn_at", null);
                if (error) throw new Error(error.message);
                await store.setMeta("consent", null);
                setHasConsent(false);
            },
            async signOut() {
                await forgetThisPhone(store);
                await forgetUser();
                await supabase.auth.signOut({ scope: "local" });
            },
            async deleteAccount() {
                const { error } = await supabase.functions.invoke("delete-account", { method: "POST" });
                if (error) throw new Error(error.message);
                await forgetUser();
                await supabase.auth.signOut({ scope: "local" });
            },
        }),
        [store, user, hasConsent, language, syncState, features, syncNow, forgetUser],
    );

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
