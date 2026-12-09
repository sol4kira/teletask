import { logStage } from "../utils/logger.js";

function toIsoString(value) {
    if (value === null || value === undefined) {
        return null;
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime())
            ? null
            : value.toISOString();
    }

    const parsed = new Date(value);

    return Number.isNaN(parsed.getTime())
        ? null
        : parsed.toISOString();
}

function buildTaskDraft(task = {}) {
    return {
        title: task.title ?? null,
        description: task.description ?? null,
        priority: task.priority ?? "medium",
        startAt: toIsoString(task.startAt),
        dueAt: toIsoString(task.dueAt),
        scheduleType: task.scheduleType ?? "unscheduled"
    };
}

function buildEditPrompt({
    message,
    currentDraft,
    referenceTime,
    timeZone,
    conversationHistory
}) {
    const history = conversationHistory
        .map(entry => {
            const speaker = entry.role === "user" ? "User" : "TeleTask";
            return `${speaker}: ${entry.content}`;
        })
        .join("\n");

    return `
        You are TeleTask's task editing assistant.
        Return JSON only. Do not include Markdown or explanations.
        Your response must follow the supplied task-edit JSON schema.

        CURRENT TASK:
        ${JSON.stringify(currentDraft, null, 2)}

        CONVERSATION HISTORY:
        ${history || "No previous conversation."}

        CURRENT USER MESSAGE:
        ${message}

        REFERENCE TIME:
        ${referenceTime}

        TIMEZONE:
        ${timeZone}

        EDIT RULES:
        1. Identify only the fields the user wants to change.
        2. Include every changed field in changedFields.
        3. Put the requested values in changes.
        4. Do not include unchanged fields in changedFields.
        5. Preserve all current task values unless the user explicitly changes them.
        6. Never clear a value unless the user explicitly asks to remove it.
        7. If the user names a field without giving its new value, ask one concise clarification question.
        8. If the user gives a partial answer to your previous question, interpret it using the conversation history.
        9. Resolve short answers in context. For example, if you asked what time in the afternoon and the user answers "2", interpret it as 2:00 PM.
        10. If the user says "tomorrow afternoon" without a specific time, ask what time they mean. If they answer "2", use 14:00.
        11. Interpret relative dates using REFERENCE TIME and TIMEZONE. Do not guess a different date.
        12. Convert date-times to UTC ISO 8601 timestamps.
        13. A date without a time uses 07:00 AM in the supplied timezone.
        14. An explicit time takes precedence over the 07:00 AM default.
        15. Do not change the task title, description, priority, or due date when the user only changes the start date.

        SCHEDULE TYPE RULES:
        16. scheduleType must be included in changedFields when its value needs to change as a consequence of a date edit.
        17. If the resulting task has a non-null startAt, its scheduleType must be "scheduled".
        18. If the resulting task has no startAt but has a non-null dueAt, its scheduleType must be "deadline".
        19. If the resulting task has neither startAt nor dueAt, its scheduleType must be "unscheduled".
        20. A task may have both startAt and dueAt. In that case it is "scheduled".
        21. Do not use "undecided" for a task that is already in review and being edited.

        RESPONSE RULES:
        22. Use status "needs_clarification" when the requested edit is ambiguous or incomplete.
        23. When status is "needs_clarification", provide one clarificationQuestion and a concise clarificationReason.
        24. When status is "ready", clarificationQuestion and clarificationReason must be null.
        25. Always return every field required by the schema. For unchanged values in changes, use null; changedFields determines which values are applied.
    `;
}

export const createTaskInterpreter = (provider) => {
    if (
        !provider ||
        typeof provider.generateTaskDraft !== "function"
    ) {
        throw new TypeError(
            "createTaskInterpreter: provider must have a generateTaskDraft(prompt) method."
        );
    }

    return {
        async interpretTaskMessage({
            message,
            referenceTime,
            timeZone,
            conversationHistory = [],
            previousDraft = null
        } = {}) {
            if (typeof message !== "string" || !message.trim()) {
                throw new TypeError(
                    "interpretTaskMessage: message must be a non-empty string."
                );
            }

            if (
                typeof referenceTime !== "string" ||
                Number.isNaN(Date.parse(referenceTime))
            ) {
                throw new TypeError(
                    "interpretTaskMessage: referenceTime must be a valid date-time string."
                );
            }

            if (typeof timeZone !== "string" || !timeZone.trim()) {
                throw new TypeError(
                    "interpretTaskMessage: timeZone must be a non-empty string."
                );
            }

            if (
                !Array.isArray(conversationHistory) ||
                conversationHistory.some(entry =>
                    !entry ||
                    !["user", "assistant"].includes(entry.role) ||
                    typeof entry.content !== "string"
                )
            ) {
                throw new TypeError(
                    "interpretTaskMessage: conversationHistory must contain valid user and assistant messages."
                );
            }

            const previousConversation = conversationHistory
                .map(entry => {
                    const speaker =
                        entry.role === "user" ? "User" : "TeleTask";

                    return `${speaker}: ${entry.content}`;
                })
                .join("\n");

            const prompt = `
                You are TeleTask, an intelligent personal task-planning assistant.
                Understand the user's intention, collect only essential information,
                and prepare a useful task for review.
                Return JSON only. Do not include Markdown or explanations.
                Your response must follow the supplied JSON schema.

                PREVIOUS STRUCTURED TASK DRAFT:
                ${previousDraft
                    ? JSON.stringify(buildTaskDraft(previousDraft), null, 2)
                    : "No previous task draft."}

                PREVIOUS CONVERSATION:
                ${previousConversation || "No previous conversation."}

                CURRENT USER MESSAGE:
                ${message}

                REFERENCE TIME:
                ${referenceTime}

                TIMEZONE:
                ${timeZone}

                TASK UNDERSTANDING RULES:
                1. Identify the action and its subject, target, or object.
                2. Ask one natural question if the action or subject is unclear.
                3. Do not create vague tasks such as "Study" when the subject is unknown.
                4. Use information from the previous conversation. Do not ask the user to repeat it.
                5. A short confirmation such as "yes" can confirm a title or suggestion from the previous assistant message.
                6. When the user confirms a suggested title, use that title.
                7. Ask only one question at a time.
                8. Do not ask for optional information unless it is needed.

                OPTIONAL INFORMATION:
                9. Do not ask for priority. Use "medium" when no priority is supplied.
                10. Description is optional. Use null when it is not supplied.
                11. Missing description or priority is not a reason to request clarification.

                SCHEDULING RULES:
                12. Use "scheduled" when the user intends to reserve time to work on the task.
                13. Use "deadline" when the user says when the task must be completed but does not provide a separate work-session start.
                14. Use "unscheduled" when the user has not expressed an intention to reserve time or set a deadline.
                15. Use "undecided" only when the user explicitly wants to schedule the task but has not decided when.
                16. scheduleType must NEVER be null.
                17. Asking what subject the user needs to study does not mean scheduling information is missing.
                18. Do not ask whether a task should be scheduled unless the user has expressed an intention to schedule it or set a deadline.
                19. If the user says an exam, event, or completion date is coming, treat it as a deadline when the date is clear.
                20. If the user gives a start date or work-session time, use "scheduled".
                21. A task can have both a start date and a due date. In that case use "scheduled".

                DATE RULES:
                22. Interpret relative dates using the supplied reference time and timezone.
                23. Calculate weekday names carefully. Do not assume "Monday" means the nearest calendar day if it has already passed.
                24. Convert all returned dates to UTC ISO 8601 timestamps.
                25. A date without an explicit time uses 07:00 AM in the supplied timezone.
                26. An explicit time takes precedence over the default.
                27. Do not ask for an exact time when the 07:00 AM default applies.
                28. Use null only when a date is unknown or not applicable.

                PRESERVING CLARIFICATION INFORMATION:
                29. Treat the previous structured draft as the source of already collected information.
                30. A clarification answer should fill in missing information.
                31. Preserve an existing title, description, priority, startAt, and dueAt unless the user explicitly corrects or replaces that value.
                32. Do not replace an existing date with null merely because the latest answer does not mention it.
                33. Do not recalculate an established date when the user answers a different clarification question.
                34. If a new startAt is supplied and dueAt already exists, preserve dueAt and use scheduleType "scheduled".
                35. If the user explicitly changes a previously collected date, use the newly requested date.

                RESPONSE RULES:
                36. Set status to "needs_clarification" only when essential task information is missing or an explicitly requested date cannot be determined.
                37. When clarification is needed, provide exactly one useful clarificationQuestion and explain the missing information in clarificationReason.
                38. Preserve all collected information in task while asking for clarification.
                39. Set status to "ready" when the task is sufficiently understood.
                40. When status is "ready", clarificationQuestion and clarificationReason must be null.
                41. Always return every field required by the JSON schema.

                TITLE EXTRACTION RULES:
                - Generate a concise, meaningful title from the action and subject in the user's message.
                - For example, "studying Java" should produce the title "Study Java".
                - For example, "finish my database assignment" should produce "Finish database assignment".
                - Do not ask the user to provide a title when an action and subject can be identified.
                - Use clarification only when the actual task or its subject cannot reasonably be determined.
                - Never invent a subject that the user did not provide.
                `;

            const startedAt = Date.now();

            logStage("Task Interpreter", {
                event: "Provider call started",
                conversationMessages: conversationHistory.length + 1
            });

            try {
                const raw = await provider.generateTaskDraft(prompt);

                logStage("Task Interpreter", {
                    event: "Provider call completed",
                    durationMs: Date.now() - startedAt
                });

                let interpretation;

                try {
                    interpretation = JSON.parse(raw);
                } catch {
                    throw new Error(
                        "interpretTaskMessage: AI provider returned invalid JSON."
                    );
                }

                return interpretation;

            } catch (error) {
                logStage("Task Interpreter", {
                    event: "Provider call failed",
                    durationMs: Date.now() - startedAt,
                    error: error.message
                });

                throw error;
            }
        },

        async interpretTaskEdit({
            message,
            currentTask,
            referenceTime,
            timeZone,
            conversationHistory = []
        } = {}) {
            if (typeof message !== "string" || !message.trim()) {
                throw new TypeError(
                    "interpretTaskEdit: message is required."
                );
            }

            if (!currentTask || typeof currentTask !== "object") {
                throw new TypeError(
                    "interpretTaskEdit: currentTask is required."
                );
            }

            if (
                typeof referenceTime !== "string" ||
                Number.isNaN(Date.parse(referenceTime))
            ) {
                throw new TypeError(
                    "interpretTaskEdit: referenceTime must be a valid date-time string."
                );
            }

            if (typeof timeZone !== "string" || !timeZone.trim()) {
                throw new TypeError(
                    "interpretTaskEdit: timeZone is required."
                );
            }

            if (
                !Array.isArray(conversationHistory) ||
                conversationHistory.some(entry =>
                    !entry ||
                    !["user", "assistant"].includes(entry.role) ||
                    typeof entry.content !== "string"
                )
            ) {
                throw new TypeError(
                    "interpretTaskEdit: conversationHistory must contain valid messages."
                );
            }

            const currentDraft = buildTaskDraft(currentTask);

            const prompt = buildEditPrompt({
                message,
                currentDraft,
                referenceTime,
                timeZone,
                conversationHistory
            });

            const startedAt = Date.now();

            logStage("Task Edit Interpreter", {
                event: "Provider call started",
                conversationMessages: conversationHistory.length + 1
            });

            try {
                const raw = await provider.generateTaskDraft(
                    prompt,
                    { type: "edit" }
                );

                logStage("Task Edit Interpreter", {
                    event: "Provider call completed",
                    durationMs: Date.now() - startedAt
                });

                try {
                    return JSON.parse(raw);
                } catch {
                    throw new Error(
                        "interpretTaskEdit: AI provider returned invalid JSON."
                    );
                }

            } catch (error) {
                logStage("Task Edit Interpreter", {
                    event: "Provider call failed",
                    durationMs: Date.now() - startedAt,
                    error: error.message
                });

                throw error;
            }
        }
    };
};