
import assert from "node:assert/strict";
import { validateTaskDraft } from "./task-validator.js";

// A valid task draft used as the starting point for our tests.
const validDraft = {
    title: "Finish database assignment",
    description: "Complete the practical exercises",
    priority: "high",
    startAt: "2026-12-06T04:00:00.000Z",
    dueAt: "2026-12-07T06:00:00.000Z",
    needsClarification: false,
    clarificationQuestion: null
};

const tests = [
    {
        name: "Valid task draft",
        draft: validDraft,
        expected: true
    },
    {
        name: "Missing title",
        draft: {
            ...validDraft,
            title: undefined
        },
        expected: false
    },
    {
        name: "Invalid priority",
        draft: {
            ...validDraft,
            priority: "urgent"
        },
        expected: false
    },
    {
        name: "Unexpected field",
        draft: {
            ...validDraft,
            userId: "12345"
        },
        expected: false
    },
    {
        name: "Invalid date",
        draft: {
            ...validDraft,
            dueAt: "2026-02-30T10:00:00.000Z"
        },
        expected: false
    },
    {
        name: "Start date after due date",
        draft: {
            ...validDraft,
            startAt: "2026-12-08T10:00:00.000Z",
            dueAt: "2026-12-07T06:00:00.000Z"
        },
        expected: false
    },
    {
        name: "Missing clarification question",
        draft: {
            ...validDraft,
            needsClarification: true,
            clarificationQuestion: null
        },
        expected: false
    },
    {
        name: "Clarification question when not needed",
        draft: {
            ...validDraft,
            needsClarification: false,
            clarificationQuestion: "What is the deadline?"
        },
        expected: false
    },
    {
        name: "Null draft",
        draft: null,
        expected: false
    },
    {
        name: "Empty title",
        draft: {
            ...validDraft,
            title: "   "
        },
        expected: false
    }
];


let passed = 0;
let failed = 0;

for (const test of tests) {
    try {
        const result = validateTaskDraft(test.draft);

        assert.equal(
            result.valid,
            test.expected,
            `Expected valid=${test.expected}, received valid=${result.valid}`
        );

        passed++;
        console.log(`PASSED: ${test.name}`);
    } catch (error) {
        failed++;
        console.error(`FAILED: ${test.name}`);
        console.error(error.message);
    }
}

console.log("\n========== TEST RESULTS ==========");
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${tests.length}`);

if (failed > 0) {
    process.exitCode = 1;
}

// Additional date-time validation tests

const additionalTests = [
    {
        name: "Reject invalid timezone offset",
        draft: {
            ...validDraft,
            dueAt: "2026-12-07T06:00:00+25:00"
        },
        expected: false
    },
    {
        name: "Reject invalid hour",
        draft: {
            ...validDraft,
            dueAt: "2026-12-07T25:00:00Z"
        },
        expected: false
    },
    {
        name: "Reject invalid minute",
        draft: {
            ...validDraft,
            dueAt: "2026-12-07T12:75:00Z"
        },
        expected: false
    },
    {
        name: "Reject invalid seconds",
        draft: {
            ...validDraft,
            dueAt: "2026-12-07T12:00:75Z"
        },
        expected: false
    },
    {
        name: "Reject date-time without timezone",
        draft: {
            ...validDraft,
            dueAt: "2026-12-07T06:00:00"
        },
        expected: false
    },
    {
        name: "Accept valid Ethiopia timezone offset",
        draft: {
            ...validDraft,
            startAt: "2026-12-06T07:00:00+03:00",
            dueAt: "2026-12-07T09:00:00+03:00"
        },
        expected: true
    },
    {
        name: "Accept fractional seconds",
        draft: {
            ...validDraft,
            dueAt: "2026-12-07T09:00:00.123Z"
        },
        expected: true
    },
    {
        name: "Reject missing dueAt field",
        draft: (() => {
            const draft = { ...validDraft };
            delete draft.dueAt;
            return draft;
        })(),
        expected: false
    },
    {
        name: "Accept a task with a past due date",
        draft: {
            ...validDraft,
            startAt:null,
            dueAt: "2020-01-01T06:00:00Z"
        },
        expected: true
    }
];

for (const test of additionalTests) {
    try {
        const result = validateTaskDraft(test.draft);

        assert.equal(
            result.valid,
            test.expected,
            `${test.name}: expected valid=${test.expected}, received valid=${result.valid}`
        );

        console.log(`PASSED: ${test.name}`);
    } catch (error) {
        console.error(`FAILED: ${test.name}`);
        console.error(error.message);
        process.exitCode = 1;
    }
}
