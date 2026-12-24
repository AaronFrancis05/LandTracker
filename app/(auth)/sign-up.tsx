import { Link } from "expo-router";
import { clsx } from "clsx";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from "react-native";

import { colors } from "@/constants/theme";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SignUp = () => {
    const [emailAddress, setEmailAddress] = useState("");
    const [password, setPassword] = useState("");
    const [fieldErrors, setFieldErrors] = useState<{ emailAddress?: string; password?: string }>({});
    const [submitError, setSubmitError] = useState<string | null>(null);

    const isDisabled = useMemo(() => {
        return !emailAddress.trim() || !password;
    }, [emailAddress, password]);

    const validateSignUp = () => {
        const nextErrors: { emailAddress?: string; password?: string } = {};

        if (!emailAddress.trim()) {
            nextErrors.emailAddress = "Email is required";
        } else if (!emailRegex.test(emailAddress.trim())) {
            nextErrors.emailAddress = "Enter a valid email address";
        }

        if (!password) {
            nextErrors.password = "Password is required";
        } else if (password.length < 8) {
            nextErrors.password = "Use at least 8 characters";
        }

        setFieldErrors(nextErrors);

        return Object.keys(nextErrors).length === 0;
    };

    // Placeholder: Phase 1 connects this to Supabase Auth and adds the emailed code step.
    const onSignUp = () => {
        setSubmitError(validateSignUp() ? "Sign-up is not ready yet. Nothing you typed was sent or saved." : null);
    };

    return (
        <SafeAreaView className="auth-safe-area">
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="auth-screen">
                <ScrollView className="auth-scroll" contentContainerClassName="auth-content" keyboardShouldPersistTaps="handled">
                    <View className="auth-brand-block">
                        <View className="auth-logo-wrap">
                            <View className="auth-logo-mark">
                                <Text className="auth-logo-mark-text">LT</Text>
                            </View>
                            <View>
                                <Text className="auth-wordmark">LandTracker</Text>
                                <Text className="auth-wordmark-sub">Check land before you pay</Text>
                            </View>
                        </View>
                        <Text className="auth-title">Create your account</Text>
                        <Text className="auth-subtitle">Create an account to save your land files.</Text>
                    </View>

                    <View className="auth-card">
                        <View className="auth-form">
                            <View className="auth-field">
                                <Text className="auth-label">Email</Text>
                                <TextInput
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    keyboardType="email-address"
                                    placeholder="you@example.com"
                                    placeholderTextColor={colors.mutedForeground}
                                    className={clsx("auth-input", fieldErrors.emailAddress && "auth-input-error")}
                                    value={emailAddress}
                                    onChangeText={setEmailAddress}
                                />
                                {fieldErrors.emailAddress ? <Text className="auth-error">{fieldErrors.emailAddress}</Text> : null}
                            </View>

                            <View className="auth-field">
                                <Text className="auth-label">Password</Text>
                                <TextInput
                                    secureTextEntry
                                    placeholder="Create a strong password"
                                    placeholderTextColor={colors.mutedForeground}
                                    className={clsx("auth-input", fieldErrors.password && "auth-input-error")}
                                    value={password}
                                    onChangeText={setPassword}
                                />
                                {fieldErrors.password ? <Text className="auth-error">{fieldErrors.password}</Text> : null}
                            </View>

                            <Text className="auth-helper">Use 8 or more characters to protect your account.</Text>

                            {submitError ? <Text className="auth-error">{submitError}</Text> : null}

                            <Pressable
                                className={clsx("auth-button", isDisabled && "auth-button-disabled")}
                                onPress={onSignUp}
                                disabled={isDisabled}
                            >
                                <Text className="auth-button-text">Create account</Text>
                            </Pressable>
                        </View>

                        <View className="auth-link-row">
                            <Text className="auth-link-copy">Already have an account?</Text>
                            <Link href="/(auth)/sign-in" className="auth-link">
                                Sign in
                            </Link>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default SignUp;
