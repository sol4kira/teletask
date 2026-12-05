
import {
    allowedFields,
    allowedPriorities
} from "./task-schema.js";

import  isValidEnumValue from "../utils/validate-enum.js";

// Check whether a value is a valid ISO date-time string.
const isValidDateTime = (value) => {
    if (typeof value !== "string") {
        return false;
    }

    const pattern =
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

    if (!pattern.test(value) || Number.isNaN(Date.parse(value))) {
        return false;
    }

    const [datePart, timePart] = value.split("T");
    const [year, month, day] = datePart.split("-").map(Number);
    const calendarDate = new Date(Date.UTC(year, month - 1, day));

    if (
        calendarDate.getUTCFullYear() !== year ||
        calendarDate.getUTCMonth() !== month - 1 ||
        calendarDate.getUTCDate() !== day
    ) {
        return false;
    }

    const [hour, minute, second] = timePart.split(/[:.]/).map(Number);

    if (hour > 23 || minute > 59 || second > 59) {
        return false;
    }
    return true;
};

export const validateTaskDraft = (draft) => {
    const errors = [];

    if (
        draft === null ||
        typeof draft !== "object" ||
        Array.isArray(draft)
    ) {
        return {
            valid: false,
            errors: ["Task draft must be an object."]
        };
    }

    const draftFields = Object.keys(draft);
    for (const field of allowedFields) {
        if (!Object.hasOwn(draft, field)) {
            errors.push(`Missing field: ${field}`);
        }
    }

    for (const field of draftFields) {
        if (!allowedFields.includes(field)) {
            errors.push(`Unexpected field: ${field}`);
        }
    }

    if (
        typeof draft.title !== "string" ||
        !draft.title.trim()
    ) {
        errors.push("Title must be a non-empty string.");
    }

    if (
        draft.description !== null &&
        typeof draft.description !== "string"
    ) {
        errors.push("Description must be a string or null.");
    }
    if (!isValidEnumValue(draft.priority, allowedPriorities)) {
        errors.push("Invalid priority.");
    }

    if (
        draft.startAt !== null &&
        !isValidDateTime(draft.startAt)
    ) {
        errors.push("Start date must be a valid ISO date-time or null.");
    }
    
    if (
        draft.dueAt !== null &&
        !isValidDateTime(draft.dueAt)
    ) {
        errors.push("Due date must be a valid ISO date-time or null.");
    }

    if (
        isValidDateTime(draft.startAt) &&
        isValidDateTime(draft.dueAt) &&
        new Date(draft.startAt) > new Date(draft.dueAt)
    ) {
        errors.push("Start date cannot be after the due date.");
    }

    if (typeof draft.needsClarification !== "boolean") {
        errors.push("needsClarification must be a boolean.");
    }

    if (
        draft.clarificationQuestion !== null &&
        typeof draft.clarificationQuestion !== "string"
    ) {
        errors.push("Clarification question must be a string or null.");
    }

    if (
        draft.needsClarification === true &&
        (
            typeof draft.clarificationQuestion !== "string" ||
            !draft.clarificationQuestion.trim()
        )
    ) {
        errors.push("A clarification question is required.");
    }

    if (
        draft.needsClarification === false &&
        draft.clarificationQuestion !== null
    ) {
        errors.push("Clarification question must be null when clarification is not needed.");
    }

    return {
        valid: errors.length === 0,
        errors
    };
};
