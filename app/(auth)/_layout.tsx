import { Stack } from "expo-router";

// Phase 1 adds the "already signed in" redirect with Supabase Auth.
export default function AuthLayout() {
    return <Stack screenOptions={{ headerShown: false }} />;
}
