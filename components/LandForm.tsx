import * as Location from "expo-location";
import { useRef, useState, type Ref } from "react";
import { Linking, View } from "react-native";

import { PinMap } from "@/components/map/PinMap";
import { Photo, type PhotoName } from "@/components/Photo";
import { Button, ChoiceCards, Choices, Disclosure, ErrorNote, Hint, TextField, type FieldRef } from "@/components/ui";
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

const pictures: Record<Interest, PhotoName> = { title: "survey", kibanja: "banana", lease: "gate", customary: "grass", unsure: "panel" };

export function InterestPart({ draft, change }: PartProps) {
    // What can be sold depends on the type of land, but only once that is known.
    const options = interestsFor(draft.tenure);
    return (
        <ChoiceCards
            label={t("file.what")}
            value={draft.interest}
            onChange={(interest) => change({ interest })}
            options={options.map((value) => ({ value, label: t(`interest.${value}`), help: t(`interest.${value}Help`), picture: <Photo name={pictures[value]} width={58} height={58} /> }))}
        />
    );
}

export function TenurePart({ draft, change }: PartProps) {
    const options = TENURES.filter((tenure) => tenure === "unsure" || interestsFor(tenure).includes(draft.interest));
    return <Choices value={draft.tenure} onChange={(tenure) => change({ tenure })} options={options.map((value) => ({ value, label: t(`tenure.${value}`) }))} />;
}

const MORE_PLACE = ["parish", "subcounty", "county"] as const;

/** Few people know these, so they stay closed unless one is already filled in. */
export function MorePlace({ draft, change }: PartProps) {
    const [open] = useState(() => MORE_PLACE.some((name) => draft[name]));
    return (
        <Disclosure title={t("file.morePlace")} open={open}>
            {MORE_PLACE.map((name) => (
                <TextField key={name} label={t(`file.${name}`)} placeholder={t("example.ifKnown")} optional maxLength={80} value={draft[name] ?? ""} onChangeText={(text) => change({ [name]: text })} />
            ))}
        </Disclosure>
    );
}

export function PlacePart({ draft, change, error, areaField }: PartProps & { error?: string | null; areaField?: Ref<FieldRef> }) {
    const districtField = useRef<FieldRef>(null);
    return (
        <View className="gap-5">
            <TextField ref={areaField} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => districtField.current?.focus()} label={t("file.area")} placeholder={t("example.village")} error={error} maxLength={80} value={draft.village ?? ""} onChangeText={(village) => change({ village })} />
            <TextField ref={districtField} label={t("file.district")} placeholder={t("example.district")} optional maxLength={80} value={draft.district ?? ""} onChangeText={(district) => change({ district })} />
            <LocationPart draft={draft} change={change} />
        </View>
    );
}

export function NumbersPart({ draft, change, sizeField }: PartProps & { sizeField?: Ref<FieldRef> }) {
    return (
        <View className="gap-5">
            {([["block", "plot"], ["volume", "folio"]] as const).map((pair) => (
                <View key={pair[0]} className="flex-row gap-3">
                    {pair.map((name) => (
                        <View key={name} className="flex-1">
                            <TextField label={t(`file.${name}`)} placeholder={t(`example.${name}`)} maxLength={40} value={draft[name] ?? ""} onChangeText={(text) => change({ [name]: text })} />
                        </View>
                    ))}
                </View>
            ))}
            <TextField
                ref={sizeField}
                label={t("file.size")}
                placeholder={t("example.minSize")}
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

/** The pin: put there by moving the map, or where the phone is now. */
function LocationPart({ draft, change }: PartProps) {
    const { busy, error, run } = useAction();
    const [turn, setTurn] = useState(0);
    const { latitude, longitude } = draft;
    const place = latitude !== null && longitude !== null ? { latitude, longitude } : null;
    const here = () =>
        run(async () => {
            const { granted } = await Location.requestForegroundPermissionsAsync();
            if (!granted) throw new Error(t("file.locationDenied"));
            const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => {
                throw new Error(t("file.locationFailed"));
            });
            change({ latitude: position.coords.latitude, longitude: position.coords.longitude });
            setTurn((now) => now + 1);
        });
    return (
        <View className="gap-3">
            <PinMap label={t("file.map")} height={240} place={place} turn={turn} onMove={change} />
            <Button kind="plain" icon="locate" busy={busy} label={t("file.here")} onPress={() => void here()} />
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <Hint>{t(place ? "file.locationSketch" : "file.noLocation")}</Hint>
        </View>
    );
}

export const openInMaps = (latitude: number, longitude: number) => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
