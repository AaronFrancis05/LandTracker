import { useCallback, useRef, useState } from "react";
import { Text, View } from "react-native";

import { Button, EmptyState, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { formatNumber, formatTime } from "@/lib/format";
import { isElsewhere, kampalaTime } from "@/lib/helpers/kampala";
import { metresBetween } from "@/lib/helpers/rules";
import type { Said } from "@/lib/video/types";

import { CallFrame, type CallHandle } from "./CallFrame";
import { AskChip, CallButton, CallButtons, CallPage } from "./parts";
import { useCall } from "./useCall";

const SHOW = ["corners", "road", "neighbour", "lc1", "building"] as const;

interface OwnerCallProps {
    visitId: string;
    /** First name of whoever is at the land. */
    name: string;
    pin: { latitude: number; longitude: number } | null;
    onEnd(): void;
}

/** The buyer far away sees the land. Only their voice goes back. */
export function OwnerCall({ visitId, name, pin, onEnd }: OwnerCallProps) {
    const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
    const [muted, setMuted] = useState(false);
    const [note, setNote] = useState<string | null>(null);
    const [asked, setAsked] = useState<"photo" | "place" | null>(null);
    const latitude = pin?.latitude;
    const longitude = pin?.longitude;
    const onSaid = useCallback(
        (words: Said) => {
            if ("photo" in words) setNote(t(words.photo === "kept" ? "live.photoKept" : "live.photoFailed", { name }));
            else if ("place" in words) {
                const { place } = words;
                if (!place) setNote(t("live.placeNo", { name }));
                else if (latitude === undefined || longitude === undefined) setNote(t("live.placeNoPin"));
                else setNote(t("live.placeAt", { name, metres: formatNumber(metresBetween(place, { latitude, longitude })) }));
            } else return;
            setAsked(null);
        },
        [name, latitude, longitude],
    );
    const frame = useRef<CallHandle>(null);
    const call = useCall(frame, null, visitId, { onSaid });
    const live = call.state === "live";
    // The line broke before the answer came, and the question is not asked again by itself.
    if (asked && !live) {
        setAsked(null);
        setNote(t(asked === "photo" ? "live.photoFailed" : "live.placeNo", { name }));
    }
    const now = new Date();
    const ask = (what: "photo" | "place") => {
        setAsked(what);
        setNote(t(what === "photo" ? "live.photoAsked" : "live.placeAsked", { name }));
        frame.current?.send({ do: "say", words: { ask: what } });
    };
    if (call.over) {
        return (
            <Screen back middle lines="page" footer={<Button label={t("live.toVisit")} onPress={onEnd} />}>
                <EmptyState icon="phone-off" title={t("live.over")} body={t("live.overOwner", { name })} />
            </Screen>
        );
    }
    return (
        <CallPage
            title={t(live ? "live.at" : call.state === "waiting" ? "live.waiting" : call.state === "lost" ? "live.lost" : "live.joining", { name })}
            lead={isElsewhere(now) ? t("home.times", { kampala: kampalaTime(now), here: formatTime(now.toISOString()) }) : t("home.time", { kampala: kampalaTime(now) })}
            live={live}
            picture={call.servers ? <CallFrame key={call.turn} ref={frame} side="owner" iceServers={call.servers} label={t("live.picture", { name })} onMessage={call.onMessage} /> : null}
            waiting={live || call.state === "lost" ? null : { name, words: call.hard ? t("live.hard") : t("live.how", { name, button: t("live.show") }) }}
            note={note ?? (call.blocked.mic ? t("live.noMic") : null)}
        >
            <View className="gap-3">
                <Text className="text-lg font-bold text-on-dark">{t("live.ask", { name })}</Text>
                <View className="flex-row flex-wrap gap-2">
                    {SHOW.map((one) => (
                        <AskChip key={one} label={t(`live.${one}`)} seen={seen.has(one)} onPress={() => setSeen((before) => new Set(before.has(one) ? [...before].filter((item) => item !== one) : [...before, one]))} />
                    ))}
                </View>
            </View>
            <CallButtons>
                <CallButton
                    icon={muted ? "mic-off" : "mic"}
                    label={t(muted ? "live.unmute" : "live.mute")}
                    on={muted}
                    disabled={call.blocked.mic}
                    onPress={() => {
                        setMuted(!muted);
                        frame.current?.send({ do: "mute", on: !muted });
                    }}
                />
                <CallButton icon="camera" label={t("live.photo")} disabled={!live || asked === "photo"} onPress={() => ask("photo")} />
                <CallButton icon="map-pin" label={t("live.place")} disabled={!live || asked === "place"} onPress={() => ask("place")} />
                <CallButton end icon="phone-off" label={t("live.end")} onPress={onEnd} />
            </CallButtons>
        </CallPage>
    );
}
