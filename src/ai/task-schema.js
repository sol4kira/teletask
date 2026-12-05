
export const allowedFields = [
    "title",
    "description",
    "priority",
    "startAt",
    "dueAt",
    "needsClarification",
    "clarificationQuestion"
];

export const allowedPriorities = ["low", "medium", "high"];

export const taskDraftSchema = {
    type: "object",
    properties: {
        title: {
            type: "string",
            minLength: 1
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
        needsClarification: {
            type: "boolean"
        },
        clarificationQuestion: {
            type: ["string", "null"]
        }
    },
    required: allowedFields,
    additionalProperties: false
};
