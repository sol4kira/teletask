
export const createTaskInterpreter = (provider) => {
    // 1. Validate the AI provider.
    if (
        !provider ||
        typeof provider.generateTaskDraft !== "function"
    ) {
        throw new TypeError(
            "createTaskInterpreter: provider must have a generateTaskDraft(prompt) method"
        );
    }

    // 2. Return the interpreter.
    return {
        async interpretTaskMessage({ message, referenceTime, timeZone } = {}) {

            // Validate the user's message.
            if (typeof message !== "string" || !message.trim()) {
                throw new TypeError(
                    "interpretTaskMessage: message must be a non-empty string"
                );
            }

            // Validate the reference time.
            if (
                typeof referenceTime !== "string" ||
                Number.isNaN(Date.parse(referenceTime))
            ) {
                throw new TypeError(
                    "interpretTaskMessage: referenceTime must be a valid date-time string"
                );
            }

            // Validate the timezone.
            if (typeof timeZone !== "string" || !timeZone.trim()) {
                throw new TypeError(
                    "interpretTaskMessage: timeZone must be a non-empty string"
                );
            }

            // 3. Build the AI prompt.
            const prompt = `
            Extract a task from the user's message.

            Use the reference time and timezone to interpret relative dates
            such as tomorrow, next Monday, or in two hours.

            Return JSON only. Do not include Markdown or explanations.

            The JSON must contain exactly these seven fields:

            {
                "title": "string",
                "description": "string or null",
                "priority": "low, medium, or high",
                "startAt": "ISO 8601 date-time or null",
                "dueAt": "ISO 8601 date-time or null",
                "needsClarification": "boolean",
                "clarificationQuestion": "string or null"
            }

            Rules:
            - Use null when a date or description is not provided.
            - Use UTC timestamps for startAt and dueAt.
            - Do not invent missing information.
            - Set needsClarification to true when essential information is ambiguous.
            - Provide a clarificationQuestion when needsClarification is true.
            - Otherwise, clarificationQuestion must be null.

            User message: ${message}
            Reference time: ${referenceTime}
            Timezone: ${timeZone}
            `;

            // 4. Request task extraction from the provider.
            const raw = await provider.generateTaskDraft(prompt);

            // 5. Parse the provider's JSON response.
            try {
                return JSON.parse(raw);
            } catch {
                throw new Error(
                    "interpretTaskMessage: AI provider returned invalid JSON"
                );
            }
        }
    };
};
