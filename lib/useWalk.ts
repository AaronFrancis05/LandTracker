import { useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";

const STEP_MS = 60;

/**
 * Counts up to `target`, one step at a time, so a boundary is walked instead of appearing. When the target grows later, only the new part is walked.
 * It is there at once when the phone asks for less movement, or when `on` is false.
 */
export function useWalk(target: number, on = true, stepMs = STEP_MS): number {
    const still = useReducedMotion();
    const [at, setAt] = useState(0);
    const walks = on && !still;
    useEffect(() => {
        if (!walks || at === target) return;
        const timer = setTimeout(() => setAt(at < target ? at + 1 : target), stepMs);
        return () => clearTimeout(timer);
    }, [walks, at, target, stepMs]);
    return walks ? Math.min(at, target) : target;
}
