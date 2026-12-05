
const ETHIOPIA_UTC_OFFSET_MINUTES = 3 * 60;

const DEFAULT_HOUR = 7;
const DEFAULT_MINUTE = 0;

const SECONDS_PER_MINUTE = 60;
const MILLISECONDS_PER_SECOND = 1000;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;

const MONTHS = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11
};

// Matches: 5 Dec 2026 or 5 Dec 2026 14:00
const DATE_PATTERN =
    /^(\d{1,2})\s+([a-z]{3})\s+(\d{4})(?:\s+(\d{2}):(\d{2}))?$/i;

// Checks whether the user explicitly included a time.
export function hasExplicitTaskTime(input) {
    if (typeof input !== "string") {
        return false;
    }

    return /^\d{1,2}\s+[a-z]{3}\s+\d{4}\s+\d{2}:\d{2}$/i
        .test(input.trim());
}

// Converts a task date into a JavaScript Date.
export function parseTaskDate(input) {
    if (typeof input !== "string") {
        return null;
    }

    const match = input.trim().match(DATE_PATTERN);

    if (!match) {
        return null;
    }

    const day = Number(match[1]);
    const month = MONTHS[match[2].toLowerCase()];
    const year = Number(match[3]);


    if (month === undefined) {
        return null;
    }

    // Use the default time unless the user provides one.
    const hour = match[4] === undefined
        ? DEFAULT_HOUR
        : Number(match[4]);

    const minute = match[5] === undefined
        ? DEFAULT_MINUTE
        : Number(match[5]);

    // Validate the time.
    if (
        hour < 0 ||
        hour >= HOURS_PER_DAY ||
        minute < 0 ||
        minute >= MINUTES_PER_HOUR
    ) {
        return null;
    }

    // Validate that the calendar date actually exists.
    const calendarDate = new Date(Date.UTC(year, month, day));

    if (
        calendarDate.getUTCFullYear() !== year ||
        calendarDate.getUTCMonth() !== month ||
        calendarDate.getUTCDate() !== day
    ) {
        return null;
    }

    // Convert Ethiopia local time into a UTC timestamp.
    const localTimeInMilliseconds = Date.UTC(
        year,
        month,
        day,
        hour,
        minute
    );

    const utcTimestamp =
    localTimeInMilliseconds -
    ETHIOPIA_UTC_OFFSET_MINUTES *
    SECONDS_PER_MINUTE *
    MILLISECONDS_PER_SECOND;

    return new Date(utcTimestamp);
}
