import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";

import { KeptNote } from "@/components/KeptNote";
import { Button, Screen, TextField, type FieldRef } from "@/components/ui";
import { t } from "@/i18n";
import { knownMe, readMe } from "@/lib/account";
import { saveMyName } from "@/lib/market/api";
import { useApp } from "@/lib/session/AppProvider";
import { savePhone } from "@/lib/session/signIn";
import { isFullPhone } from "@/lib/session/signInRules";
import { useAction } from "@/lib/useAction";
import { useDraft } from "@/lib/useDraft";

const NAME_MIN = 2;
const NAME_MAX = 80;
const PHONE_MAX = 30;

/** One thing at a time: the name, or the phone number. */
export default function EditProfile() {
    const isPhone = useLocalSearchParams<{ what?: string }>().what === "phone";
    const { user, store, features } = useApp();
    const [me] = useState(() => knownMe(store));
    const before = (isPhone ? me?.phone : me?.name) ?? "";
    const { value, change, restored, clear, startAgain } = useDraft(isPhone ? "profile:phone" : "profile:name", () => before, before);
    const field = useRef<FieldRef>(null);
    const [wrong, setWrong] = useState(false);
    const { busy, error, run } = useAction();
    const save = () => {
        const text = value.trim().replace(/\s+/g, " ");
        // A number can be taken away again, a name cannot.
        if (isPhone ? text && !isFullPhone(text) : text.length < NAME_MIN) {
            setWrong(true);
            return field.current?.focus();
        }
        const userId = user?.id;
        if (!userId) return;
        void run(async () => {
            if (text !== before) {
                await (isPhone ? savePhone(text || null) : saveMyName(userId, text));
                await readMe(store, userId, features.marketplace_enabled);
            }
            await clear();
            router.back();
        });
    };
    const kind = isPhone
        ? ({ placeholder: t("example.phone"), keyboardType: "phone-pad", autoComplete: "tel", textContentType: "telephoneNumber", maxLength: PHONE_MAX } as const)
        : ({ placeholder: t("example.name"), autoCapitalize: "words", autoComplete: "name", textContentType: "name", maxLength: NAME_MAX } as const);
    return (
        <Screen back title={t(isPhone ? "messages.phone" : "profile.yourName")} error={error} footer={<Button label={t("common.save")} busy={busy} onPress={save} />}>
            <KeptNote show={restored} onStartAgain={startAgain} />
            <TextField
                {...kind}
                ref={field}
                autoFocus
                label={t(isPhone ? "profile.phone" : "profile.name")}
                help={t(isPhone ? "profile.phoneHelp" : me?.reviewer ? "profile.nameReviewer" : "profile.nameHelp")}
                value={value}
                onChangeText={(text) => {
                    change(() => text);
                    setWrong(false);
                }}
                error={wrong ? t(isPhone ? "profile.phoneWrong" : "profile.nameNeeded") : undefined}
                returnKeyType="done"
                submitBehavior="submit"
                onSubmitEditing={save}
            />
        </Screen>
    );
}
