
import assert from "node:assert/strict";
import { validateTaskInterpretation } from "../task-validator.js";

// A valid ready interpretation with a scheduled task.
const validReadyInterpretation = {
    status: "ready",
    task: {
        title: "Finish database assignment",
        description: "Complete the practical exercises",
        priority: "high",
        startAt: "2026-12-06T04:00:00.000Z",
        dueAt: "2026-12-07T06:00:00.000Z",
        scheduleType: "scheduled"
    },
    clarificationQuestion: null,
    clarificationReason: null
};

// A valid interpretation that needs more information.
const validClarificationInterpretation = {
    status: "needs_clarification",
    task: {
        title: null,
        description: null,
        priority: "medium",
        startAt: null,
        dueAt: null,
        scheduleType: "unscheduled"
    },
    clarificationQuestion: "What subject do you want to study?",
    clarificationReason: "The task does not specify what you want to study."
};

const tests = [
    {
        name: "Valid scheduled task",
        draft: validReadyInterpretation,
        expected: true
    },
    {
        name: "Valid unscheduled task",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: null,
                dueAt: null,
                scheduleType: "unscheduled"
            }
        },
        expected: true
    },
    {
        name: "Valid deadline task",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: null,
                dueAt: "2026-12-07T06:00:00.000Z",
                scheduleType: "deadline"
            }
        },
        expected: true
    },
    {
        name: "Valid clarification response",
        draft: validClarificationInterpretation,
        expected: true
    },
    {
        name: "Missing title in ready task",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                title: null
            }
        },
        expected: false
    },
    {
        name: "Empty title in ready task",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                title: "   "
            }
        },
        expected: false
    },
    {
        name: "Invalid priority",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                priority: "urgent"
            }
        },
        expected: false
    },
    {
        name: "Unexpected field in task",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                userId: "12345"
            }
        },
        expected: false
    },
    {
        name: "Missing task field",
        draft: {
            ...validReadyInterpretation,
            task: (() => {
                const task = { ...validReadyInterpretation.task };
                delete task.dueAt;
                return task;
            })()
        },
        expected: false
    },
    {
        name: "Invalid interpretation status",
        draft: {
            ...validReadyInterpretation,
            status: "pending"
        },
        expected: false
    },
    {
        name: "Missing clarification question",
        draft: {
            ...validClarificationInterpretation,
            clarificationQuestion: null
        },
        expected: false
    },
    {
        name: "Missing clarification reason",
        draft: {
            ...validClarificationInterpretation,
            clarificationReason: null
        },
        expected: false
    },
    {
        name: "Clarification question when task is ready",
        draft: {
            ...validReadyInterpretation,
            clarificationQuestion: "What is the deadline?"
        },
        expected: false
    },
    {
        name: "Clarification reason when task is ready",
        draft: {
            ...validReadyInterpretation,
            clarificationReason: "Some information is missing."
        },
        expected: false
    },
    {
        name: "Null interpretation",
        draft: null,
        expected: false
    },
    {
        name: "Unexpected outer field",
        draft: {
            ...validReadyInterpretation,
            userId: "12345"
        },
        expected: false
    },
    {
        name: "Scheduled task without start date",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: null
            }
        },
        expected: false
    },
    {
        name: "Deadline task without due date",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: null,
                dueAt: null,
                scheduleType: "deadline"
            }
        },
        expected: false
    },
    {
        name: "Unscheduled task with a start date",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                scheduleType: "unscheduled"
            }
        },
        expected: false
    },
    {
        name: "Ready task with undecided schedule",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: null,
                dueAt: null,
                scheduleType: "undecided"
            }
        },
        expected: false
    },
    {
        name: "Start date after due date",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: "2026-12-08T10:00:00.000Z",
                dueAt: "2026-12-07T06:00:00.000Z"
            }
        },
        expected: false
    }
];

const additionalDateTests = [
    {
        name: "Reject invalid calendar date",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-02-30T10:00:00.000Z"
            }
        },
        expected: false
    },
    {
        name: "Reject invalid timezone offset",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-12-07T06:00:00+25:00"
            }
        },
        expected: false
    },
    {
        name: "Reject invalid hour",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-12-07T25:00:00Z"
            }
        },
        expected: false
    },
    {
        name: "Reject invalid minute",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-12-07T12:75:00Z"
            }
        },
        expected: false
    },
    {
        name: "Reject invalid seconds",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-12-07T12:00:75Z"
            }
        },
        expected: false
    },
    {
        name: "Reject date-time without timezone",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-12-07T06:00:00"
            }
        },
        expected: false
    },
    {
        name: "Accept Ethiopia timezone offset",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: "2026-12-06T07:00:00+03:00",
                dueAt: "2026-12-07T09:00:00+03:00"
            }
        },
        expected: true
    },
    {
        name: "Accept fractional seconds",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                dueAt: "2026-12-07T09:00:00.123Z"
            }
        },
        expected: true
    },
    {
        name: "Accept a past deadline",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                startAt: null,
                dueAt: "2020-01-01T06:00:00Z",
                scheduleType: "deadline"
            }
        },
        expected: true
    },
    {
        name: "Accept incomplete deadline while clarification is needed",
        draft: {
            ...validClarificationInterpretation,
            task: {
                ...validClarificationInterpretation.task,
                scheduleType: "deadline",
                dueAt: null
            }
        },
        expected: true
    },
    {
        name: "Reject ready deadline without due date",
        draft: {
            ...validReadyInterpretation,
            task: {
                ...validReadyInterpretation.task,
                scheduleType: "deadline",
                startAt: null,
                dueAt: null
            }
        },
        expected: false
    }
];

const allTests = [...tests, ...additionalDateTests];

let passed = 0;
let failed = 0;

for (const test of allTests) {
    try {
        const result = validateTaskInterpretation(test.draft);

        assert.equal(
            result.valid,
            test.expected,
            `Expected valid=${test.expected}, received valid=${result.valid}. Errors: ${result.errors.join("; ")}`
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
console.log(`Total: ${allTests.length}`);

if (failed > 0) {
    process.exitCode = 1;
}
