
import { createGeminiProvider } from "../ai/gemini-provider.js";
import { createGroqProvider } from "../ai/groq-provider.js";

// Register the available AI providers here.
const providers = {
    gemini: createGeminiProvider,
    groq: createGroqProvider
};

export const createAIProvider = ({
    providerName = process.env.AI_PROVIDER || "gemini"
} = {}) => {

    // Normalize the provider name.
    const selectedProvider = providerName.trim().toLowerCase();

    // Find the selected provider's factory.
    const providerFactory = providers[selectedProvider];

    // Reject unsupported provider names.
    if (!providerFactory) {
        const availableProviders = Object.keys(providers).join(", ");

        throw new Error(
            `Unsupported AI provider: "${selectedProvider}". ` +
            `Available providers: ${availableProviders}.`
        );
    }

    // Create and return the selected provider.
    return providerFactory();
};
