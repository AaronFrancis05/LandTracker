import { router } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { BigSign, Button, Hint, Screen, TextField, Title, type FieldRef } from "@/components/ui";
import { t } from "@/i18n";
import { changePassword } from "@/lib/session/signIn";
import { PASSWORD_MIN } from "@/lib/session/signInRules";
import { useApp } from "@/lib/session/AppProvider";
import { useAction } from "@/lib/useAction";

export default function Password() {
    const { user } = useApp();
    const [now, setNow] = useState("");
    const [next, setNext] = useState("");
    const nowField = useRef<FieldRef>(null);
    const nextField = useRef<FieldRef>(null);
    const [wrong, setWrong] = useState<{ now?: string; next?: string }>({});
    const [done, setDone] = useState(false);
    const { busy, error, setError, run } = useAction();

    if (done) {
        return (
            <Screen middle footer={<Button label={t("password.back")} onPress={() => router.back()} />}>
                <View className="items-center gap-7">
                    <BigSign icon="check" />
                    <Title center lead={t("password.doneBody")}>
                        {t("password.done")}
                    </Title>
                </View>
            </Screen>
        );
    }

    const refuse = (field: "now" | "next", text: string) => {
        setWrong({ [field]: text });
        (field === "now" ? nowField : nextField).current?.focus();
    };
    const save = () => {
        const email = user?.email;
        if (!email) return;
        if (!now) return refuse("now", t("signIn.passwordNeeded"));
        if (next.length < PASSWORD_MIN) return refuse("next", t("signIn.passwordRule", { min: PASSWORD_MIN }));
        if (next === now) return refuse("next", t("password.same"));
        void run(async () => {
            if (await changePassword(email, now, next)) setDone(true);
            else refuse("now", t("password.wrong"));
        });
    };
    const typed = (set: (text: string) => void) => (text: string) => {
        set(text);
        setWrong({});
        setError(null);
    };
    return (
        <Screen back title={t("password.title")} error={error} footer={<Button label={t("password.save")} busy={busy} onPress={save} />}>
            <TextField
                ref={nowField}
                secret
                label={t("password.now")}
                placeholder={t("example.password")}
                value={now}
                onChangeText={typed(setNow)}
                error={wrong.now}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => nextField.current?.focus()}
            />
            <TextField
                ref={nextField}
                secret
                label={t("signIn.newPassword")}
                placeholder={t("example.newPassword")}
                help={t("signIn.passwordRule", { min: PASSWORD_MIN })}
                value={next}
                onChangeText={typed(setNext)}
                error={wrong.next}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="go"
                onSubmitEditing={save}
            />
            <Hint>{t("password.forgot")}</Hint>
        </Screen>
    );
}
