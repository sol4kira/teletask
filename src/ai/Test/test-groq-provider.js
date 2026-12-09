
import "dotenv/config";

import { createGroqProvider } from "../groq-provider.js";
import { createTaskInterpreter } from "../task-interpreter.js";
import { validateTaskDraft } from "../task-validator.js";

const provider = createGroqProvider();

const interpreter = createTaskInterpreter(provider);

const runTest = async () => {
    try {
        console.log("\nStarting live Groq test...\n");

        const draft = await interpreter.interpretTaskMessage({
            message:
                "Schedule studying Java tomorrow from 4:00 PM to 5:00 PM. Set priority to medium.",
            referenceTime: new Date().toISOString(),
            timeZone: "Africa/Addis_Ababa"
        });

        console.log("Generated task draft:");
        console.log(JSON.stringify(draft, null, 2));

        const validation = validateTaskDraft(draft);

        console.log("\nValidation result:");
        console.log(JSON.stringify(validation, null, 2));

        if (!validation.valid) {
            throw new Error("Groq generated an invalid task draft.");
        }

        console.log("\nGroq live test PASSED.");

    } catch (error) {
        console.error("\nGroq live test FAILED:");
        console.error(error.message);

        process.exitCode = 1;
    }
};

runTest();
