
import "dotenv/config";

import { createGeminiProvider } from "../gemini-provider.js";
import { createTaskInterpreter } from "../task-interpreter.js";
import { validateTaskDraft } from "../task-validator.js";

const provider = createGeminiProvider();
const interpreter = createTaskInterpreter(provider);

const draft = await interpreter.interpretTaskMessage({
    message: "I need to review my Java notes tomorrow at 4 PM.",
    referenceTime: new Date().toISOString(),
    timeZone: "Africa/Addis_Ababa"
});

console.log("\n========== GEMINI DRAFT ==========");
console.log(JSON.stringify(draft, null, 2));

const validation = validateTaskDraft(draft);

console.log("\n========== VALIDATION ==========");
console.log(validation);

if (!validation.valid) {
    process.exitCode = 1;
} else {
    console.log("\nLIVE GEMINI TEST PASSED.");
}
