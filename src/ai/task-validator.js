
import {
    allowedFields,
    allowedPriorities,
    allowedScheduleTypes,
    allowedInterpretationStatuses
} from "./task-schema.js";

import isValidEnumValue from "../utils/validate-enum.js";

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

// Check that an object contains exactly the expected fields.
const validateObjectFields = (object, expectedFields, label, errors) => {
    if (
        object === null ||
        typeof object !== "object" ||
        Array.isArray(object)
    ) {
        errors.push(`${label} must be an object.`);
        return false;
    }

    for (const field of expectedFields) {
        if (!Object.hasOwn(object, field)) {
            errors.push(`Missing ${label} field: ${field}`);
        }
    }

    for (const field of Object.keys(object)) {
        if (!expectedFields.includes(field)) {
            errors.push(`Unexpected ${label} field: ${field}`);
        }
    }

    return true;
};

const validateTaskData = (task, status, errors) => {
    const isObject = validateObjectFields(
        task,
        allowedFields,
        "task",
        errors
    );

    if (!isObject) {
        return;
    }

    // A task title may be incomplete while clarification is needed.
    if (
        status === "ready" &&
        (typeof task.title !== "string" || !task.title.trim())
    ) {
        errors.push("A ready task must have a non-empty title.");
    }

    if (
        task.title !== null &&
        typeof task.title !== "string"
    ) {
        errors.push("Title must be a string or null.");
    }

    if (
        task.description !== null &&
        typeof task.description !== "string"
    ) {
        errors.push("Description must be a string or null.");
    }

    if (!isValidEnumValue(task.priority, allowedPriorities)) {
        errors.push("Invalid priority.");
    }

    if (!isValidEnumValue(task.scheduleType, allowedScheduleTypes)) {
        errors.push("Invalid schedule type.");
    }

    if (
        task.startAt !== null &&
        !isValidDateTime(task.startAt)
    ) {
        errors.push("Start date must be a valid ISO date-time or null.");
    }

    if (
        task.dueAt !== null &&
        !isValidDateTime(task.dueAt)
    ) {
        errors.push("Due date must be a valid ISO date-time or null.");
    }

    if (
        isValidDateTime(task.startAt) &&
        isValidDateTime(task.dueAt) &&
        new Date(task.startAt) > new Date(task.dueAt)
    ) {
        errors.push("Start date cannot be after the due date.");
    }

    // Validate the relationship between schedule type and dates.
    switch (task.scheduleType) {
        case "scheduled":
            if (
                status === "ready" &&
                !isValidDateTime(task.startAt)
            ) {
                errors.push("A scheduled task requires a valid start date.");
            }
            break;

        case "deadline":
            if (
                status === "ready" &&
                !isValidDateTime(task.dueAt)
            ) {
                errors.push("A deadline task requires a valid due date.");
            }

            if (task.startAt !== null) {
                errors.push("A deadline task cannot have a scheduled start date.");
            }
            break;

        case "unscheduled":
            if (task.startAt !== null || task.dueAt !== null) {
                errors.push("An unscheduled task cannot have start or due dates.");
            }
            break;

        case "undecided":
            if (status === "ready") {
                errors.push("A ready task cannot have an undecided schedule.");
            }
            break;
    }
};

export const validateTaskInterpretation = (interpretation) => {
    const errors = [];

    const interpretationFields = [
        "status",
        "task",
        "clarificationQuestion",
        "clarificationReason"
    ];

    const isObject = validateObjectFields(
        interpretation,
        interpretationFields,
        "interpretation",
        errors
    );

    if (!isObject) {
        return {
            valid: false,
            errors
        };
    }

    const { status, task, clarificationQuestion, clarificationReason } =
        interpretation;

    if (
        !isValidEnumValue(status, allowedInterpretationStatuses)
    ) {
        errors.push("Invalid interpretation status.");
    }

    validateTaskData(task, status, errors);

    if (status === "needs_clarification") {
        if (
            typeof clarificationQuestion !== "string" ||
            !clarificationQuestion.trim()
        ) {
            errors.push("A clarification question is required.");
        }

        if (
            typeof clarificationReason !== "string" ||
            !clarificationReason.trim()
        ) {
            errors.push("A clarification reason is required.");
        }
    }

    if (status === "ready") {
        if (clarificationQuestion !== null) {
            errors.push(
                "Clarification question must be null when the task is ready."
            );
        }

        if (clarificationReason !== null) {
            errors.push(
                "Clarification reason must be null when the task is ready."
            );
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
};
export const validateTaskEdit = (edit) => {
    const errors = [];

    const editFields = [
        "status",
        "changedFields",
        "changes",
        "clarificationQuestion",
        "clarificationReason"
    ];

    const isObject = validateObjectFields(
        edit,
        editFields,
        "edit",
        errors
    );

    if (!isObject) {
        return { valid: false, errors };
    }

    const {
        status,
        changedFields,
        changes,
        clarificationQuestion,
        clarificationReason
    } = edit;

    if (!allowedInterpretationStatuses.includes(status)) {
        errors.push("Invalid edit status.");
    }

    if (!Array.isArray(changedFields)) {
        errors.push("changedFields must be an array.");
    } else {
        if (new Set(changedFields).size !== changedFields.length) {
            errors.push("changedFields cannot contain duplicates.");
        }

        for (const field of changedFields) {
            if (!allowedFields.includes(field)) {
                errors.push(`Invalid changed field: ${field}`);
            }
        }
    }

    const changesValid = validateObjectFields(
        changes,
        allowedFields,
        "changes",
        errors
    );

    if (changesValid && Array.isArray(changedFields)) {
        for (const field of changedFields) {
            const value = changes[field];

            switch (field) {
                case "title":
                    if (typeof value !== "string" || !value.trim()) {
                        errors.push("Updated title must be non-empty.");
                    }
                    break;

                case "description":
                    if (value !== null && typeof value !== "string") {
                        errors.push("Description must be a string or null.");
                    }
                    break;

                case "priority":
                    if (!isValidEnumValue(value, allowedPriorities)) {
                        errors.push("Invalid updated priority.");
                    }
                    break;

                case "scheduleType":
                    if (!isValidEnumValue(value, allowedScheduleTypes)) {
                        errors.push("Invalid updated schedule type.");
                    }
                    break;

                case "startAt":
                case "dueAt":
                    if (value !== null && !isValidDateTime(value)) {
                        errors.push(`${field} must be a valid ISO date-time or null.`);
                    }
                    break;
            }
        }
    }

    if (status === "ready" && changedFields.length === 0) {
        errors.push("A ready edit must change at least one field.");
    }

    if (status === "needs_clarification") {
        if (
            typeof clarificationQuestion !== "string" ||
            !clarificationQuestion.trim()
        ) {
            errors.push("An edit clarification question is required.");
        }

        if (
            typeof clarificationReason !== "string" ||
            !clarificationReason.trim()
        ) {
            errors.push("An edit clarification reason is required.");
        }
    }

    if (status === "ready") {
        if (clarificationQuestion !== null || clarificationReason !== null) {
            errors.push("Clarification fields must be null when edit is ready.");
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
};
// Temporary compatibility alias for existing imports.
export const validateTaskDraft = validateTaskInterpretation;
