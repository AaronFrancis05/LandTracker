import * as Location from "expo-location";
import { useState } from "react";
import { Linking, View } from "react-native";

import { Body, Button, Choices, Disclosure, ErrorState, Heading, TextField, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import { interestsFor, TENURES, type Interest } from "@/lib/checks";
import type { LandFile } from "@/lib/store/types";
import { useAction } from "@/lib/useAction";

export type Draft = LandFile & { sizeText: string };
interface PartProps {
    draft: Draft;
    change(part: Partial<Draft>): void;
}

export const toDraft = (file: LandFile): Draft => ({ ...file, sizeText: file.size_m2 ? String(file.size_m2) : "" });

const readSize = (text: string) => Number(text.replace(/[,\s]/g, ""));
export const sizeError = (draft: Draft) =>
    draft.sizeText.trim() && !(readSize(draft.sizeText) > 0) ? t("file.sizeWrong") : null;

const clean = (text: string | null) => text?.trim() || null;

export function fromDraft({ sizeText, ...file }: Draft): LandFile {
    return {
        ...file,
        title: file.title.trim(),
        district: clean(file.district), county: clean(file.county), subcounty: clean(file.subcounty), parish: clean(file.parish),
        village: clean(file.village), block: clean(file.block), plot: clean(file.plot), volume: clean(file.volume), folio: clean(file.folio),
        size_m2: sizeText.trim() ? readSize(sizeText) : null,
    };
}

const interestIcons: Record<Interest, IconName> = { title: "certificate", kibanja: "house-line", lease: "key", customary: "users-three", unsure: "question" };

export function InterestPart({ draft, change }: PartProps) {
    // What can be sold depends on the type of land, but only once that is known.
    const options = interestsFor(draft.tenure);
    return (
        <Choices
            value={draft.interest}
            onChange={(interest) => change({ interest })}
            options={options.map((value) => ({ value, label: t(`interest.${value}`), help: t(`interest.${value}Help`), icon: interestIcons[value] }))}
        />
    );
}

export function TenurePart({ draft, change }: PartProps) {
    const options = TENURES.filter((tenure) => tenure === "unsure" || interestsFor(tenure).includes(draft.interest));
    return (
        <Choices
            value={draft.tenure}
            onChange={(tenure) => change({ tenure })}
            options={options.map((value) => ({ value, label: t(`tenure.${value}`) }))}
        />
    );
}

const MORE_PLACE = ["parish", "subcounty", "county"] as const;

function PlaceFields({ draft, change }: PartProps) {
    // Few people know these, so they stay closed unless one is already filled in.
    const [open] = useState(() => MORE_PLACE.some((name) => draft[name]));
    const field = (name: "village" | "district" | (typeof MORE_PLACE)[number]) => (
        <TextField key={name} label={t(`file.${name}`)} optional maxLength={80} value={draft[name] ?? ""} onChangeText={(text) => change({ [name]: text })} />
    );
    return (
        <>
            {field("village")}
            {field("district")}
            <Disclosure title={t("file.morePlace")} open={open}>
                {MORE_PLACE.map(field)}
            </Disclosure>
        </>
    );
}

export function PlacePart({ draft, change, error }: PartProps & { error?: string | null }) {
    return (
        <View className="gap-6">
            <TextField
                label={t("file.titleLabel")}
                help={t("file.titleExample")}
                error={error}
                maxLength={120}
                value={draft.title}
                onChangeText={(title) => change({ title })}
            />
            <PlaceFields draft={draft} change={change} />
            <LocationPart draft={draft} change={change} />
        </View>
    );
}

export function NumbersPart({ draft, change }: PartProps) {
    return (
        <View className="gap-6">
            {([["block", "plot"], ["volume", "folio"]] as const).map((pair) => (
                <View key={pair[0]} className="flex-row gap-4">
                    {pair.map((name) => (
                        <View key={name} className="flex-1">
                            <TextField label={t(`file.${name}`)} maxLength={40} value={draft[name] ?? ""} onChangeText={(text) => change({ [name]: text })} />
                        </View>
                    ))}
                </View>
            ))}
            <TextField
                label={t("file.size")}
                optional
                keyboardType="decimal-pad"
                help={t("file.sizeHelp")}
                error={sizeError(draft)}
                value={draft.sizeText}
                onChangeText={(sizeText) => change({ sizeText })}
            />
        </View>
    );
}

function LocationPart({ draft, change }: PartProps) {
    const { busy, error, run } = useAction();
    const hasPin = draft.latitude !== null && draft.longitude !== null;
    const save = () =>
        run(async () => {
            const { granted } = await Location.requestForegroundPermissionsAsync();
            if (!granted) throw new Error(t("file.locationDenied"));
            const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => {
                throw new Error(t("file.locationFailed"));
            });
            change({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        });
    return (
        <View className="gap-4">
            <Heading>{t("file.location")}</Heading>
            <Body muted>{hasPin ? `${draft.latitude?.toFixed(5)}, ${draft.longitude?.toFixed(5)}. ${t("file.locationSketch")}` : `${t("file.noLocation")} ${t("file.locationHelp")}`}</Body>
            <Button kind="secondary" icon="crosshair" busy={busy} label={t(hasPin ? "file.locationReplace" : "file.locationSave")} onPress={save} />
            {error ? <ErrorState message={error} /> : null}
        </View>
    );
}

export const openInMaps = (latitude: number, longitude: number) =>
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
