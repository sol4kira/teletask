
import assert from "node:assert/strict";
import { createTaskInterpreter } from "../task-interpreter.js";

// Mock AI response matching our existing seven-field schema.
const validDraft = {
    title: "Study database systems",
    description: null,
    priority: "medium",
    startAt: null,
    dueAt: "2026-12-06T06:00:00.000Z",
    needsClarification: false,
    clarificationQuestion: null
};

// Mock provider so we can test without connecting to Gemini.
const mockProvider = {
    async generateTaskDraft(prompt) {
        return JSON.stringify(validDraft);
    }
};

const validInput = {
    message: "Remind me to study databases tomorrow at 9 AM",
    referenceTime: "2026-12-05T18:00:00+03:00",
    timeZone: "Africa/Addis_Ababa"
};

let passed = 0;
let failed = 0;

const runTest = async (name, testFunction) => {
    try {
        await testFunction();
        console.log(`PASSED: ${name}`);
        passed++;
    } catch (error) {
        console.error(`FAILED: ${name}`);
        console.error(error.message);
        failed++;
    }
};

// TEST 1: Reject missing provider.
await runTest("Reject missing provider", async () => {
    assert.throws(
        () => createTaskInterpreter(null),
        TypeError
    );
});

// TEST 2: Reject provider without required method.
await runTest("Reject invalid provider method", async () => {
    assert.throws(
        () => createTaskInterpreter({ generate: async () => "{}" }),
        TypeError
    );
});

// TEST 3: Reject empty message.
await runTest("Reject empty message", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            ...validInput,
            message: "   "
        }),
        TypeError
    );
});

// TEST 4: Reject missing reference time.
await runTest("Reject missing reference time", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            message: validInput.message,
            timeZone: validInput.timeZone
        }),
        TypeError
    );
});

// TEST 5: Reject invalid reference time.
await runTest("Reject invalid reference time", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            ...validInput,
            referenceTime: "not-a-date"
        }),
        TypeError
    );
});

// TEST 6: Reject missing timezone.
await runTest("Reject missing timezone", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            message: validInput.message,
            referenceTime: validInput.referenceTime
        }),
        TypeError
    );
});

// TEST 7: Accept valid input and return task draft.
await runTest("Accept valid input and return task draft", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    const result = await interpreter.interpretTaskMessage(validInput);

    assert.deepEqual(result, validDraft);
});

// TEST 8: Reject malformed provider JSON.
await runTest("Reject malformed provider JSON", async () => {
    const invalidProvider = {
        async generateTaskDraft() {
            return "This is not JSON";
        }
    };

// TEST 9: Verify provider receives all time context.
await runTest("Pass message, reference time, and timezone to provider", async () => {
    let receivedPrompt = "";

    const trackingProvider = {
        async generateTaskDraft(prompt) {
            receivedPrompt = prompt;
            return JSON.stringify(validDraft);
        }
    };

    const interpreter = createTaskInterpreter(trackingProvider);

    await interpreter.interpretTaskMessage(validInput);

    assert.ok(
        receivedPrompt.includes(validInput.message),
        "Prompt must contain the original message"
    );

    assert.ok(
        receivedPrompt.includes(validInput.referenceTime),
        "Prompt must contain the reference time"
    );

    assert.ok(
        receivedPrompt.includes(validInput.timeZone),
        "Prompt must contain the timezone"
    );
});


    const interpreter = createTaskInterpreter(invalidProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage(validInput),
        {
            message: "interpretTaskMessage: AI provider returned invalid JSON"
        }
    );
});

// Final results.
console.log("\n========== TEST RESULTS ==========");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
    process.exitCode = 1;
}
