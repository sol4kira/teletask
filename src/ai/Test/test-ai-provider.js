
import "dotenv/config";

import { createAIProvider } from "../../config/ai-provider.js";

try {
    const provider = createAIProvider();

    console.log("Provider initialized successfully.");
    console.log("Available method:", typeof provider.generateTaskDraft);

} catch (error) {
    console.error("Provider initialization failed:");
    console.error(error.message);

    process.exitCode = 1;
}
