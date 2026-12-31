import { atTime, formatDate, formatDay, formatTime } from "@/lib/format";

/** Uganda is three hours ahead of world time all year. It has no summer time. */
const HOURS = 3;

/** The same moment as the clock on a wall in Kampala shows it. */
const wall = (at: Date) => new Date(at.getTime() + (HOURS * 60 + at.getTimezoneOffset()) * 60_000);
/** The phone is somewhere with another time than Kampala. */
export const isElsewhere = (at = new Date()) => at.getTimezoneOffset() !== -HOURS * 60;

export const kampalaTime = (value: string | Date) => formatTime(wall(new Date(value)).toISOString());
export const kampalaDay = (value: string | Date) => formatDay(wall(new Date(value)).toISOString());
export const kampalaDate = (value: string | Date) => formatDate(wall(new Date(value)).toISOString());

/** A day and a time that somebody chose for Kampala, as the real moment. */
export function atKampala(day: string, time: string): Date | null {
    return atTime(day, time) ? new Date(`${day}T${time}:00+03:00`) : null;
}
