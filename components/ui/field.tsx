import { clsx } from "clsx";
import { useState, type ComponentProps, type ComponentRef, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { FadeIn } from "react-native-reanimated";

import { Enter, Knob } from "@/components/motion";
import { Icon, IconButton, SignIcon, type IconName } from "@/components/ui/icon";
import { Group } from "@/components/ui/list";
import { Small } from "@/components/ui/text";
import { colors, motion, shadows } from "@/constants/theme";
import { t } from "@/i18n";

/** The message box: one line that grows, with the send button beside it. */
export function Composer({ label, sendLabel, value, onChangeText, onSend, busy }: { label: string; sendLabel: string; value: string; onChangeText(text: string): void; onSend(): void; busy: boolean }) {
    return (
        <View className="flex-row items-end gap-2.5">
            <TextInput
                accessibilityLabel={label}
                placeholder={label}
                placeholderTextColor={colors.placeholder}
                value={value}
                onChangeText={onChangeText}
                multiline
                rows={1}
                maxLength={2000}
                className="max-h-32 min-h-13 flex-1 rounded-chip border border-field-line bg-paper px-4 py-3 text-base font-normal text-foreground outline-none"
            />
            <IconButton main icon="send" label={sendLabel} busy={busy} disabled={!value.trim()} onPress={onSend} />
        </View>
    );
}

/** One short line about what to change in a form. */
export const FormError = ({ children }: { children: string }) => (
    <Enter entering={FadeIn.duration(motion.normal)}>
        <View accessibilityLiveRegion="polite" className="flex-row gap-2">
            <View className="pt-0.5">
                <SignIcon sign="stop" />
            </View>
            <Text className="flex-1 text-sm font-medium text-foreground">{children}</Text>
        </View>
    </Enter>
);

/** The name over a field or over a set of choices. */
export const FieldLabel = ({ children, optional = false }: { children: string; optional?: boolean }) => (
    <Text className="text-md font-semibold text-foreground">
        {children}
        {optional ? <Text className="font-normal text-muted-foreground"> ({t("common.optional")})</Text> : null}
    </Text>
);

/** The white box of a field. The green or red edge lies over it, so nothing moves when it comes. */
export const FieldBox = ({ children, focused = false, wrong = false, tall = false }: { children: ReactNode; focused?: boolean; wrong?: boolean; tall?: boolean }) => (
    <View className={clsx("flex-row items-center gap-3 rounded-field border border-field-line bg-paper px-4", tall ? "min-h-16" : "min-h-13.5")}>
        {children}
        {focused || wrong ? <View pointerEvents="none" className={clsx("absolute rounded-field border-2", wrong ? "border-destructive" : "border-primary")} style={styles.edge} /> : null}
    </View>
);

/** To bring a field into view and open the keyboard: `useRef<FieldRef>(null)`. */
export type FieldRef = ComponentRef<typeof TextInput>;

type FieldProps = Omit<ComponentProps<typeof TextInput>, "className" | "placeholder"> & {
    label: string;
    /** An example or a hint. It goes away while typing, so what people must know is in `help`. */
    placeholder: string;
    error?: string | null;
    help?: string;
    optional?: boolean;
    icon?: IconName;
    /** After what is typed: a unit such as m², or an icon. */
    after?: ReactNode;
    /** Letters that are always there, such as UGX. */
    before?: string;
    /** For a short code. */
    large?: boolean;
    /** For a password. The eye shows what was typed. */
    secret?: boolean;
};

export function TextField({ label, error, help, optional = false, icon, after, before, large = false, secret = false, onFocus, onBlur, ...input }: FieldProps) {
    const [focused, setFocused] = useState(false);
    const [shown, setShown] = useState(false);
    return (
        <View className="gap-2">
            <FieldLabel optional={optional}>{label}</FieldLabel>
            <FieldBox focused={focused} wrong={Boolean(error)} tall={large}>
                {icon ? <Icon name={icon} color="mutedForeground" size={21} /> : null}
                {before ? <Text className="text-base font-semibold text-foreground">{before}</Text> : null}
                <TextInput
                    accessibilityLabel={label}
                    accessibilityHint={error ?? help}
                    aria-invalid={Boolean(error)}
                    placeholderTextColor={colors.placeholder}
                    onFocus={(event) => {
                        setFocused(true);
                        onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        setFocused(false);
                        onBlur?.(event);
                    }}
                    className={clsx("min-w-0 flex-1 self-stretch py-3 text-foreground outline-none", large ? "text-2xl font-semibold tracking-widest" : "text-base font-normal", input.multiline && "min-h-24")}
                    textAlignVertical={input.multiline ? "top" : "center"}
                    {...(secret && { secureTextEntry: !shown, autoCapitalize: "none", autoCorrect: false })}
                    {...input}
                />
                {typeof after === "string" ? <Text className="text-base font-normal text-muted-foreground">{after}</Text> : after}
                {secret ? (
                    <View className="-mr-2.5">
                        <IconButton icon={shown ? "eye-off" : "eye"} size={22} label={t(shown ? "signIn.hide" : "signIn.show")} onPress={() => setShown(!shown)} />
                    </View>
                ) : null}
            </FieldBox>
            {error ? <FormError>{error}</FormError> : help ? <Small>{help}</Small> : null}
        </View>
    );
}

/** The ring of a choice, with a dot when it is the chosen one. */
const Ring = ({ on }: { on: boolean }) => (
    <View className={clsx("h-6 w-6 items-center justify-center rounded-full border-2", on ? "border-primary" : "border-control")}>{on ? <View className="rounded-full bg-primary" style={styles.dot} /> : null}</View>
);

interface ChoiceProps<T extends string> {
    options: { value: T; label: string; help?: string }[];
    value: T | null;
    onChange(value: T): void;
}

/** One from a list: a ring before each line. It answers at once. */
export function Choices<T extends string>({ options, value, onChange }: ChoiceProps<T>) {
    return (
        <View accessibilityRole="radiogroup">
            <Group>
                {options.map((option) => {
                    const selected = option.value === value;
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: selected }}
                            aria-checked={selected}
                            onPress={() => onChange(option.value)}
                            className="min-h-14.5 flex-row items-center gap-3.5 px-4 py-2.5 active:bg-soft"
                        >
                            <Ring on={selected} />
                            <View className="flex-1 gap-0.5">
                                <Text className="text-base font-medium text-foreground">{option.label}</Text>
                                {option.help ? <Small>{option.help}</Small> : null}
                            </View>
                        </Pressable>
                    );
                })}
            </Group>
        </View>
    );
}

interface ChoiceCardsProps<T extends string> {
    label: string;
    options: { value: T; label: string; help?: string; icon?: IconName; picture?: ReactNode }[];
    value: T | null;
    onChange(value: T): void;
}

/** One from a few, each on a card of its own. With pictures the ring stands before the card, with icons it stands on it. */
export function ChoiceCards<T extends string>({ label, options, value, onChange }: ChoiceCardsProps<T>) {
    return (
        <View accessibilityRole="radiogroup" accessibilityLabel={label} className="gap-2.5">
            {options.map(({ value: own, label: name, help, icon, picture }) => {
                const selected = own === value;
                return (
                    <Pressable key={own} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected} onPress={() => onChange(own)} className="flex-row items-center gap-3 active:opacity-80">
                        {picture ? <Ring on={selected} /> : null}
                        <View className={clsx("flex-1 flex-row items-center gap-3.5 rounded-photo border py-2.5", picture ? "min-h-21 pl-2.5 pr-3" : "min-h-19 px-4", selected ? "border-primary bg-selected" : "border-border bg-paper")} style={shadows.card}>
                            {picture ? (
                                selected ? (
                                    <View className="h-14.5 w-14.5 items-center justify-center">
                                        <View className="h-[38px] w-[38px] items-center justify-center rounded-full bg-primary">
                                            <Icon name="check" color="onPrimary" size={21} line={2.4} />
                                        </View>
                                    </View>
                                ) : (
                                    <View className="overflow-hidden rounded-[9px]">{picture}</View>
                                )
                            ) : icon ? (
                                <Icon name={icon} size={25} />
                            ) : null}
                            <View className="flex-1 gap-0.5">
                                <Text className="text-base font-semibold text-foreground">{name}</Text>
                                {help ? <Text className="text-xs font-normal text-muted-foreground">{help}</Text> : null}
                            </View>
                            {picture ? null : <Ring on={selected} />}
                            {selected ? <View pointerEvents="none" className="absolute rounded-photo border-2 border-primary" style={styles.edge} /> : null}
                        </View>
                    </Pressable>
                );
            })}
        </View>
    );
}

interface ChipsProps<T extends string> {
    label: string;
    options: { value: T; label: string }[];
    value: T | null;
    onChange(value: T): void;
    /** wrap: on as many lines as they need. slide: on one line that slides. fill: two or three answers, as wide as the page. */
    look?: "wrap" | "slide" | "fill";
}

/** Short choices side by side. The chosen one has a green edge. */
export function Chips<T extends string>({ label, options, value, onChange, look = "wrap" }: ChipsProps<T>) {
    const chips = options.map((option) => {
        const selected = option.value === value;
        return (
            <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                aria-checked={selected}
                onPress={() => onChange(option.value)}
                className={clsx("items-center justify-center border-[1.5px] active:opacity-70", look === "fill" ? "min-h-13.5 min-w-20 flex-1 rounded-tab px-2" : "min-h-11 rounded-chip px-4", selected ? "border-primary bg-selected" : "border-soft bg-soft")}
            >
                <Text className={clsx("text-center font-semibold", look === "fill" ? "text-base" : "text-sm", selected ? "text-primary" : "text-foreground")}>{option.label}</Text>
            </Pressable>
        );
    });
    if (look === "slide") {
        return (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5.5 grow-0" contentContainerClassName="px-5.5" keyboardShouldPersistTaps="handled">
                <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row gap-2">
                    {chips}
                </View>
            </ScrollView>
        );
    }
    return (
        <View accessibilityRole="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-2">
            {chips}
        </View>
    );
}

/** Two or three ways to see the same thing. The open one is green. With large text they slide. */
export function Segments<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange(value: NoInfer<T>): void }) {
    return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5.5 grow-0" contentContainerClassName="min-w-full px-5.5" keyboardShouldPersistTaps="handled">
            <View accessibilityRole="tablist" className="flex-1 flex-row gap-2">
                {options.map((option) => {
                    const selected = option.value === value;
                    return (
                        <Pressable
                            key={option.value}
                            accessibilityRole="tab"
                            accessibilityState={{ selected }}
                            aria-selected={selected}
                            onPress={() => onChange(option.value)}
                            className={clsx("min-h-11.5 grow items-center justify-center rounded-tab px-3.5 active:opacity-80", selected ? "bg-primary" : "bg-soft")}
                        >
                            <Text className={clsx("text-sm font-semibold", selected ? "text-on-primary" : "text-foreground")}>{option.label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </ScrollView>
    );
}

/** A box to tick in a Group. It is never ticked for anyone. */
export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange(value: boolean): void }) => (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} aria-checked={value} onPress={() => onChange(!value)} className="min-h-14.5 flex-row items-start gap-3.5 px-4 py-3.5 active:bg-soft">
        <View className={clsx("h-[26px] w-[26px] items-center justify-center rounded-check border-[1.5px]", value ? "border-primary bg-selected" : "border-control bg-paper")}>{value ? <Icon name="check" color="primary" size={17} line={2.6} /> : null}</View>
        <Text className="flex-1 text-base font-normal text-foreground">{label}</Text>
    </Pressable>
);

/** On or off in a Group. It works at once, without a button to save. */
export const Switch = ({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange(value: boolean): void }) => (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} aria-checked={value} onPress={() => onChange(!value)} className="min-h-15 flex-row items-center gap-3.5 px-4 py-2.5 active:opacity-80">
        <View className="flex-1 gap-0.5">
            <Text className="text-base font-medium text-foreground">{label}</Text>
            {detail ? <Small>{detail}</Small> : null}
        </View>
        <View className={clsx("h-8 w-13 justify-center rounded-full px-[3px]", value ? "bg-primary" : "bg-switch-off")}>
            <Knob on={value} by={20} style={styles.knob} />
        </View>
    </Pressable>
);

const styles = StyleSheet.create({
    edge: { left: -1, right: -1, top: -1, bottom: -1 },
    dot: { width: 13, height: 13 },
    knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.onPrimary, ...shadows.button },
});
