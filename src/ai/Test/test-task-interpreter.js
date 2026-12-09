
import test from "node:test";
import assert from "node:assert/strict";
import { createTaskInterpreter } from "../task-interpreter.js";

// Current interpretation structure.
const validDraft = {
    status: "ready",
    task: {
        title: "Study database systems",
        description: null,
        priority: "medium",
        startAt: null,
        dueAt: "2026-12-06T06:00:00.000Z",
        scheduleType: "deadline"
    },
    clarificationQuestion: null,
    clarificationReason: null
};

// Mock provider: no external AI API calls.
const mockProvider = {
    async generateTaskDraft() {
        return JSON.stringify(validDraft);
    }
};

const validInput = {
    message: "Remind me to study databases tomorrow at 9 AM",
    referenceTime: "2026-12-05T18:00:00+03:00",
    timeZone: "Africa/Addis_Ababa"
};

// TEST 1
test("Reject missing provider", () => {
    assert.throws(
        () => createTaskInterpreter(null),
        TypeError
    );
});

// TEST 2
test("Reject invalid provider method", () => {
    assert.throws(
        () => createTaskInterpreter({
            generate: async () => "{}"
        }),
        TypeError
    );
});

// TEST 3
test("Reject empty message", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            ...validInput,
            message: "   "
        }),
        TypeError
    );
});

// TEST 4
test("Reject missing reference time", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            message: validInput.message,
            timeZone: validInput.timeZone
        }),
        TypeError
    );
});

// TEST 5
test("Reject invalid reference time", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            ...validInput,
            referenceTime: "not-a-date"
        }),
        TypeError
    );
});

// TEST 6
test("Reject missing timezone", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage({
            message: validInput.message,
            referenceTime: validInput.referenceTime
        }),
        TypeError
    );
});

// TEST 7
test("Accept valid input and return interpretation", async () => {
    const interpreter = createTaskInterpreter(mockProvider);

    const result = await interpreter.interpretTaskMessage(validInput);

    assert.deepEqual(result, validDraft);
});

// TEST 8
test("Reject malformed provider JSON", async () => {
    const invalidProvider = {
        async generateTaskDraft() {
            return "This is not JSON";
        }
    };

    const interpreter = createTaskInterpreter(invalidProvider);

    await assert.rejects(
        interpreter.interpretTaskMessage(validInput),
        {
            message: "interpretTaskMessage: AI provider returned invalid JSON."
        }
    );
});

// TEST 9
test("Pass message, reference time, and timezone to provider", async () => {
    let receivedPrompt = "";

    const trackingProvider = {
        async generateTaskDraft(prompt) {
            receivedPrompt = prompt;
            return JSON.stringify(validDraft);
        }
    };

    const interpreter = createTaskInterpreter(trackingProvider);

    await interpreter.interpretTaskMessage(validInput);

    assert.ok(receivedPrompt.includes(validInput.message));
    assert.ok(receivedPrompt.includes(validInput.referenceTime));
    assert.ok(receivedPrompt.includes(validInput.timeZone));
});


test("Include title extraction rules and return the generated task title", async () => {
    let receivedPrompt;

    const expectedInterpretation = {
        status: "ready",
        task: {
            title: "Study Java",
            description: null,
            priority: "medium",
            startAt: "2026-12-10T13:00:00.000Z",
            dueAt: "2026-12-10T14:00:00.000Z",
            scheduleType: "scheduled"
        },
        clarificationQuestion: null,
        clarificationReason: null
    };

    const provider = {
        async generateTaskDraft(prompt) {
            receivedPrompt = prompt;
            return JSON.stringify(expectedInterpretation);
        }
    };

    const interpreter = createTaskInterpreter(provider);

    const result = await interpreter.interpretTaskMessage({
        message: "Schedule studying Java tomorrow from 4 PM to 5 PM.",
        referenceTime: "2026-12-09T10:00:00+03:00",
        timeZone: "Africa/Addis_Ababa"
    });

    // Verify that the title extraction instructions reach the provider.
    assert.ok(
        receivedPrompt.includes(
            'For example, "studying Java" should produce the title "Study Java".'
        )
    );

    assert.ok(
        receivedPrompt.includes(
            "Do not ask the user to provide a title when an action and subject can be identified."
        )
    );

    // Verify that the interpreter returns the structured response.
    assert.equal(result.status, "ready");
    assert.equal(result.task.title, "Study Java");
    assert.equal(result.task.scheduleType, "scheduled");
});