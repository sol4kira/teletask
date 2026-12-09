
export const allowedFields = [
    "title",
    "description",
    "priority",
    "startAt",
    "dueAt",
    "scheduleType"
];

export const allowedPriorities = [
    "low",
    "medium",
    "high"
];

export const allowedScheduleTypes = [
    "scheduled",
    "deadline",
    "unscheduled",
    "undecided"
];

export const allowedInterpretationStatuses = [
    "needs_clarification",
    "ready"
];

// Describes the task information extracted by the AI.
export const taskDataSchema = {
    type: "object",

    properties: {
        title: {
            type: ["string", "null"]
        },

        description: {
            type: ["string", "null"]
        },

        priority: {
            type: "string",
            enum: allowedPriorities
        },

        startAt: {
            type: ["string", "null"],
            format: "date-time"
        },

        dueAt: {
            type: ["string", "null"],
            format: "date-time"
        },

        scheduleType: {
            type: "string",
            enum: allowedScheduleTypes
        }
    },

    required: allowedFields,

    additionalProperties: false
};

// Describes the complete AI interpretation response.
export const taskInterpretationSchema = {
    type: "object",

    properties: {
        status: {
            type: "string",
            enum: allowedInterpretationStatuses
        },

        task: taskDataSchema,

        clarificationQuestion: {
            type: ["string", "null"]
        },

        clarificationReason: {
            type: ["string", "null"]
        }
    },

    required: [
        "status",
        "task",
        "clarificationQuestion",
        "clarificationReason"
    ],

    additionalProperties: false
};
export const taskEditSchema = {
    type: "object",
    properties: {
        status: {
            type: "string",
            enum: ["ready", "needs_clarification"]
        },
        changedFields: {
            type: "array",
            items: {
                type: "string",
                enum: allowedFields
            }
        },
        changes: {
            type: "object",
            properties: {
                title: { type: ["string", "null"] },
                description: { type: ["string", "null"] },
                priority: {
                    type: ["string", "null"],
                    enum: ["low", "medium", "high", null]
                },
                startAt: { type: ["string", "null"] },
                dueAt: { type: ["string", "null"] },
                scheduleType: {
                    type: ["string", "null"],
                    enum: [...allowedScheduleTypes, null]
                }
            },
            required: allowedFields,
            additionalProperties: false
        },
        clarificationQuestion: {
            type: ["string", "null"]
        },
        clarificationReason: {
            type: ["string", "null"]
        }
    },
    required: [
        "status",
        "changedFields",
        "changes",
        "clarificationQuestion",
        "clarificationReason"
    ],
    additionalProperties: false
};

// Temporary compatibility alias for existing provider imports.
// Provider adapters will need to be updated for the new nested schema.
export const taskDraftSchema = taskInterpretationSchema;
