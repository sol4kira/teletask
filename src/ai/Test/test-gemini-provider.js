
import test from "node:test";
import assert from "node:assert/strict";
import { createGeminiProvider } from "../gemini-provider.js";

const validPrompt = "Extract a task from: Study databases tomorrow.";

const validResponse = {
    status: "ready",
    task: {
        title: "Study databases",
        description: null,
        priority: "medium",
        startAt: null,
        dueAt: "2026-12-06T06:00:00.000Z",
        scheduleType: "deadline"
    },
    clarificationQuestion: null,
    clarificationReason: null
};

// Creates a mock Gemini client.
const createMockClient = (response = JSON.stringify(validResponse)) => ({
    models: {
        async generateContent() {
            return { text: response };
        }
    }
});

// 1. Reject a missing API key when no client is injected.
test("Reject missing API key", () => {
    assert.throws(
        () => createGeminiProvider({
            apiKey: "",
            client: undefined
        }),
        /GEMINI_API_KEY is missing/
    );
});

// 2. Reject an invalid Gemini client.
test("Reject invalid Gemini client", () => {
    assert.throws(
        () => createGeminiProvider({
            client: {}
        }),
        /invalid Gemini client/
    );
});

// 3. Reject an empty prompt.
test("Reject empty prompt", async () => {
    const provider = createGeminiProvider({
        client: createMockClient()
    });

    await assert.rejects(
        provider.generateTaskDraft("   "),
        TypeError
    );
});

// 4. Return a valid Gemini JSON response.
test("Return Gemini JSON response", async () => {
    const provider = createGeminiProvider({
        client: createMockClient()
    });

    const result = await provider.generateTaskDraft(validPrompt);

    assert.equal(typeof result, "string");
    assert.deepEqual(JSON.parse(result), validResponse);
});

// 5. Verify the task interpretation request configuration.
test("Send structured interpretation schema to Gemini", async () => {
    let receivedRequest;

    const trackingClient = {
        models: {
            async generateContent(request) {
                receivedRequest = request;
                return { text: JSON.stringify(validResponse) };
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

    const schema = receivedRequest.config.responseJsonSchema;

    assert.ok(schema);
    assert.deepEqual(
        schema.required,
        [
            "status",
            "task",
            "clarificationQuestion",
            "clarificationReason"
        ]
    );

    assert.deepEqual(
        schema.properties.task.required,
        [
            "title",
            "description",
            "priority",
            "startAt",
            "dueAt",
            "scheduleType"
        ]
    );
});

// 6. Verify the task edit request uses the edit schema.
test("Send structured edit schema to Gemini", async () => {
    let receivedRequest;

    const trackingClient = {
        models: {
            async generateContent(request) {
                receivedRequest = request;
                return { text: "{}" };
            }
        }
    };

    const provider = createGeminiProvider({
        client: trackingClient
    });

    await provider.generateTaskDraft(validPrompt, {
        type: "edit"
    });

    const schema = receivedRequest.config.responseJsonSchema;

    assert.deepEqual(
        schema.required,
        [
            "status",
            "changedFields",
            "changes",
            "clarificationQuestion",
            "clarificationReason"
        ]
    );

    assert.deepEqual(
        schema.properties.changes.required,
        [
            "title",
            "description",
            "priority",
            "startAt",
            "dueAt",
            "scheduleType"
        ]
    );
});

// 7. Reject an empty Gemini response.
test("Reject empty Gemini response", async () => {
    const provider = createGeminiProvider({
        client: createMockClient("")
    });

    await assert.rejects(
        provider.generateTaskDraft(validPrompt),
        /Gemini returned an empty response/
    );
});

// 8. Propagate Gemini API errors.
test("Propagate Gemini API errors", async () => {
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
