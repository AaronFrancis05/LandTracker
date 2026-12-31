import { useCallback, useRef, useState } from "react";
import { Text } from "react-native";

import { Button, EmptyState, Screen } from "@/components/ui";
import { t } from "@/i18n";
import { addTaskFrame, type TaskKey } from "@/lib/helpers/api";
import { whereTaken } from "@/lib/proof";
import type { Said } from "@/lib/video/types";

import { CallFrame, type CallHandle } from "./CallFrame";
import { CallButton, CallButtons, CallPage } from "./parts";
import { useCall } from "./useCall";

interface HelperCallProps {
    taskKey: TaskKey;
    folder: string;
    /** Who asked for the visit. */
    owner: string;
    onEnd(): void;
}

/** Whoever is at the land shows it with the camera of their phone. */
export function HelperCall({ taskKey, folder, owner, onEnd }: HelperCallProps) {
    const [muted, setMuted] = useState(false);
    const [note, setNote] = useState<string | null>(null);
    const frame = useRef<CallHandle>(null);
    const token = "token" in taskKey ? taskKey.token : null;
    const taskId = "taskId" in taskKey ? taskKey.taskId : null;
    const say = (words: Said) => frame.current?.send({ do: "say", words });
    const onSaid = useCallback(
        (words: Said) => {
            if (!("ask" in words) || words.ask !== "place") return;
            setNote(t("live.placeShared", { name: owner }));
            void whereTaken().then((place) => {
                if (!place) setNote(t("live.placeOff"));
                say({ place: place && { latitude: place.latitude, longitude: place.longitude } });
            });
        },
        [owner],
    );
    const onPhoto = useCallback(
        (data: string | null) => {
            const keep = async () => {
                if (!data) throw new Error("no picture");
                await addTaskFrame(token ? { token } : { taskId: taskId ?? "" }, folder, data, await whereTaken());
            };
            void keep().then(
                () => {
                    say({ photo: "kept" });
                    setNote(t("live.photoTaken", { name: owner }));
                },
                () => say({ photo: "failed" }),
            );
        },
        [token, taskId, folder, owner],
    );
    const call = useCall(frame, token, taskId, { onSaid, onPhoto });
    const live = call.state === "live";
    if (call.over || call.blocked.camera) {
        return (
            <Screen back onBack={onEnd} middle lines="page" footer={call.over ? <Button label={t("live.toTasks")} onPress={onEnd} /> : <Button icon="refresh" label={t("common.tryAgain")} onPress={call.again} />}>
                {call.over ? <EmptyState icon="phone-off" title={t("live.over")} body={t("live.overHelper", { name: owner })} /> : <EmptyState icon="camera" title={t("live.noCamera")} body={t("live.noCameraBody")} />}
            </Screen>
        );
    }
    return (
        <CallPage
            title={t(live ? "live.sees" : call.state === "waiting" ? "live.waiting" : call.state === "lost" ? "live.lost" : "live.joining", { name: owner })}
            live={live}
            picture={
                call.servers ? (
                    <CallFrame key={call.turn} ref={frame} side="helper" iceServers={call.servers} label={t("live.own")} onMessage={call.onMessage} />
                ) : null
            }
            note={note ?? (call.hard ? t("live.hard") : call.blocked.mic ? t("live.noMic") : null)}
        >
            <Text className="text-base font-normal text-on-dark">{t("live.may", { name: owner })}</Text>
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
                <CallButton icon="switch-camera" label={t("live.turn")} onPress={() => frame.current?.send({ do: "turn" })} />
                <CallButton end icon="phone-off" label={t("live.end")} onPress={onEnd} />
            </CallButtons>
        </CallPage>
    );
}
