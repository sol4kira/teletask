
import Groq from "groq-sdk";
import { taskInterpretationSchema,taskEditSchema } from "./task-schema.js";
import { logStage } from "../utils/logger.js";

export const createGroqProvider = ({
    apiKey = process.env.GROQ_API_KEY,
    model = process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    client
} = {}) => {

    // Validate the API key unless a client is injected for testing.
    if (!client && (!apiKey || !apiKey.trim())) {
        throw new Error(
            "createGroqProvider: GROQ_API_KEY is missing."
        );
    }

    // Create the Groq client or use the injected test client.
    const groq = client ?? new Groq({ apiKey });

    // Verify that the client supports Groq chat completions.
    if (typeof groq.chat?.completions?.create !== "function") {
        throw new TypeError(
            "createGroqProvider: invalid Groq client."
        );
    }

    return {
        async generateTaskDraft(prompt, { type = "creation" } = {}) {

            // Validate the incoming prompt.
            if (typeof prompt !== "string" || !prompt.trim()) {
                throw new TypeError(
                    "generateTaskDraft: prompt must be a non-empty string."
                );
            }

            const startedAt = Date.now();

            logStage("Groq", {
                event: "API request started",
                model
            });

            try {
                // Request structured output using the shared interpretation schema.
                const response = await groq.chat.completions.create({
                    model,

                    messages: [
                        {
                            role: "user",
                            content: prompt
                        }
                    ],

                    response_format: {
                        type: "json_schema",
                        json_schema: {
                            name: type === "edit"
                                ? "task_edit"
                                : "task_interpretation",
                            strict: true,
                            schema: type === "edit"
                                ? taskEditSchema
                                : taskInterpretationSchema
                        }
                    },

                    reasoning_effort: "low",
                    include_reasoning: false
                });

                const durationMs = Date.now() - startedAt;

                // Log Groq response metadata.
                logStage("Groq", {
                    event: "API response received",
                    model: response.model || model,
                    durationMs,
                    promptTokens: response.usage?.prompt_tokens,
                    outputTokens: response.usage?.completion_tokens
                });

                // Extract the generated JSON text.
                const generatedText =
                    response.choices?.[0]?.message?.content;

                // Reject empty or unexpected responses.
                if (
                    typeof generatedText !== "string" ||
                    !generatedText.trim()
                ) {
                    throw new Error(
                        "generateTaskDraft: Groq returned an empty response."
                    );
                }

                logStage("Groq", {
                    event: "Generated text extracted"
                });

                return generatedText;

            } catch (error) {

                // Log the failure and preserve the original error.
                logStage("Groq", {
                    event: "API request failed",
                    durationMs: Date.now() - startedAt,
                    error: error.message
                });

                throw error;
            }
        }
    };
};
