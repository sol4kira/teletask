
import { GoogleGenAI } from "@google/genai";
import { allowedFields, taskDraftSchema } from "./task-schema.js";

// Gemini's structured-output schema.
// Keep backend-only validation rules in task-validator.js.
const geminiTaskDraftSchema = {
    ...taskDraftSchema,
    properties: {
        ...taskDraftSchema.properties,
        title: {
            type: "string",
            description: "A short, meaningful title for the task."
        }
    },
    propertyOrdering: allowedFields
};

export const createGeminiProvider = ({
    apiKey = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL || "gemini-3.8-flash",
    client
} = {}) => {

    // Check that an API key is available unless a test client is injected.
    if (!client && (!apiKey || !apiKey.trim())) {
        throw new Error(
            "createGeminiProvider: GEMINI_API_KEY is missing."
        );
    }

    // Initialize the Gemini client, or use an injected client for testing.
    const gemini = client || new GoogleGenAI({ apiKey });

    // Verify that the client supports content generation.
    if (typeof gemini.models?.generateContent !== "function") {
        throw new TypeError(
            "createGeminiProvider: invalid Gemini client."
        );
    }

    return {
        async generateTaskDraft(prompt) {

            // Validate the incoming prompt.
            if (typeof prompt !== "string" || !prompt.trim()) {
                throw new TypeError(
                    "generateTaskDraft: prompt must be a non-empty string."
                );
            }

            // Send the prompt to Gemini and request structured JSON.
            const response = await gemini.models.generateContent({
                model,
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseJsonSchema: geminiTaskDraftSchema
                }
            });

            // Extract the generated JSON string.
            const generatedText = response.text;

            if (
                typeof generatedText !== "string" ||
                !generatedText.trim()
            ) {
                throw new Error(
                    "generateTaskDraft: Gemini returned an empty response."
                );
            }

            return generatedText;
        }
    };
};
