
import { GoogleGenAI } from "@google/genai";
import { allowedFields, taskInterpretationSchema,taskEditSchema } from "./task-schema.js";
import { logStage } from "../utils/logger.js";

// Gemini supports propertyOrdering, so define the order
// for both the interpretation response and its nested task.
const geminiTaskInterpretationSchema = {
    ...taskInterpretationSchema,
    propertyOrdering: [
        "status",
        "task",
        "clarificationQuestion",
        "clarificationReason"
    ],
    properties: {
        ...taskInterpretationSchema.properties,
        task: {
            ...taskInterpretationSchema.properties.task,
            propertyOrdering: allowedFields
        }
    }
};
const geminiTaskEditSchema = {
    ...taskEditSchema,
    propertyOrdering: [
        "status",
        "changedFields",
        "changes",
        "clarificationQuestion",
        "clarificationReason"
    ],
    properties: {
        ...taskEditSchema.properties,
        changes: {
            ...taskEditSchema.properties.changes,
            propertyOrdering: allowedFields
        }
    }
};

export const createGeminiProvider = ({
    apiKey = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL || "gemini-3.8-flash",
    client
} = {}) => {

    if (!client && (!apiKey || !apiKey.trim())) {
        throw new Error(
            "createGeminiProvider: GEMINI_API_KEY is missing."
        );
    }

    const gemini = client || new GoogleGenAI({ apiKey });

    if (typeof gemini.models?.generateContent !== "function") {
        throw new TypeError(
            "createGeminiProvider: invalid Gemini client."
        );
    }

    return {
        async generateTaskDraft(prompt, { type = "creation" } = {}) {

            if (typeof prompt !== "string" || !prompt.trim()) {
                throw new TypeError(
                    "generateTaskDraft: prompt must be a non-empty string."
                );
            }

            const startedAt = Date.now();

            logStage("Gemini", {
                event: "API request started",
                model
            });

            try {
                const response = await gemini.models.generateContent({
                    model,
                    contents: prompt,
                    config: {
                        responseMimeType: "application/json",
                        responseJsonSchema: type === "edit"? geminiTaskEditSchema: geminiTaskInterpretationSchema,
                        thinkingConfig: {
                            thinkingLevel: "LOW"
                        }
                    }
                });

                const durationMs = Date.now() - startedAt;

                logStage("Gemini", {
                    event: "API response received",
                    model: response.modelVersion || model,
                    durationMs,
                    promptTokens: response.usageMetadata?.promptTokenCount,
                    outputTokens: response.usageMetadata?.candidatesTokenCount
                });

                const generatedText = response.text;

                if (
                    typeof generatedText !== "string" ||
                    !generatedText.trim()
                ) {
                    throw new Error(
                        "generateTaskDraft: Gemini returned an empty response."
                    );
                }

                logStage("Gemini", {
                    event: "Generated text extracted"
                });

                return generatedText;

            } catch (error) {
                logStage("Gemini", {
                    event: "API request failed",
                    durationMs: Date.now() - startedAt,
                    error: error.message
                });

                throw error;
            }
        }
    };
};
