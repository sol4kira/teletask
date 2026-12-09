
import assert from "node:assert/strict";
import { createGeminiProvider } from "../gemini-provider.js";

let passed = 0;
let failed = 0;

const validPrompt = "Extract a task from: Study databases tomorrow.";

const validResponse = {
    title: "Study databases",
    description: null,
    priority: "medium",
    startAt: null,
    dueAt: "2026-12-06T06:00:00.000Z",
    needsClarification: false,
    clarificationQuestion: null
};

// Creates a mock Gemini client.
const createMockClient = (response = JSON.stringify(validResponse)) => {
    return {
        models: {
            async generateContent(request) {
                return {
                    text: response
                };
            }
        }
    };
};

// Test runner.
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

// TEST 1: Reject missing API key when no client is injected.
await runTest("Reject missing API key", async () => {
    assert.throws(
        () => createGeminiProvider({
            apiKey: "",
            client: undefined
        }),
        /GEMINI_API_KEY is missing/
    );
});

// TEST 2: Reject invalid Gemini client.
await runTest("Reject invalid Gemini client", async () => {
    assert.throws(
        () => createGeminiProvider({
            client: {}
        }),
        /invalid Gemini client/
    );
});

// TEST 3: Reject empty prompt.
await runTest("Reject empty prompt", async () => {
    const provider = createGeminiProvider({
        client: createMockClient()
    });

    await assert.rejects(
        provider.generateTaskDraft("   "),
        TypeError
    );
});

// TEST 4: Accept valid prompt and return JSON.
await runTest("Return Gemini JSON response", async () => {
    const provider = createGeminiProvider({
        client: createMockClient()
    });

    const result = await provider.generateTaskDraft(validPrompt);

    assert.equal(typeof result, "string");
    assert.deepEqual(JSON.parse(result), validResponse);
});

// TEST 5: Verify Gemini receives the correct request configuration.
await runTest("Send structured JSON request to Gemini", async () => {
    let receivedRequest;

    const trackingClient = {
        models: {
            async generateContent(request) {
                receivedRequest = request;

                return {
                    text: JSON.stringify(validResponse)
                };
            }
        }
    };

    const provider = createGeminiProvider({
        client: trackingClient
    });

    await provider.generateTaskDraft(validPrompt);

    assert.equal(receivedRequest.contents, validPrompt);

    assert.equal(
        receivedRequest.config.responseMimeType,
        "application/json"
    );

    assert.ok(receivedRequest.config.responseJsonSchema);

    assert.deepEqual(
        receivedRequest.config.responseJsonSchema.required,
        [
            "title",
            "description",
            "priority",
            "startAt",
            "dueAt",
            "needsClarification",
            "clarificationQuestion"
        ]
    );
});

// TEST 6: Reject empty Gemini response.
await runTest("Reject empty Gemini response", async () => {
    const provider = createGeminiProvider({
        client: createMockClient("")
    });

    await assert.rejects(
        provider.generateTaskDraft(validPrompt),
        /Gemini returned an empty response/
    );
});

// TEST 7: Propagate Gemini API errors.
await runTest("Propagate Gemini API errors", async () => {
    const failingClient = {
        models: {
            async generateContent() {
                throw new Error("Simulated Gemini API failure");
            }
        }
    };

    const provider = createGeminiProvider({
        client: failingClient
    });

    await assert.rejects(
        provider.generateTaskDraft(validPrompt),
        /Simulated Gemini API failure/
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
