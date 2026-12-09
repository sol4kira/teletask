
import { createGeminiProvider } from "../ai/gemini-provider.js";
import { createGroqProvider } from "../ai/groq-provider.js";

// Register the available AI providers.
const providers = {
    gemini: createGeminiProvider,
    groq: createGroqProvider
};

export const createAIProvider = ({
    providerName = process.env.AI_PROVIDER || "groq",
    providerFactories = providers
} = {}) => {

    // Ensure the provider name is a valid string.
    if (
        typeof providerName !== "string" ||
        providerName.trim().length === 0
    ) {
        throw new Error(
            "AI provider name must be a non-empty string."
        );
    }

    // Normalize the provider name.
    const selectedProvider = providerName.trim().toLowerCase();

    // Find the selected provider's factory.
    const providerFactory = providerFactories[selectedProvider];

    // Reject unsupported provider names.
    if (typeof providerFactory !== "function") {
        const availableProviders = Object.keys(providerFactories).join(", ");

        throw new Error(
            `Unsupported AI provider: "${selectedProvider}". ` +
            `Available providers: ${availableProviders}.`
        );
    }

    // Create and return the selected provider.
    return providerFactory();
};
