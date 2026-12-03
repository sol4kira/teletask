
import { connectDB } from "./config/database.js";

import {
    createPlan,
    updatePlan,
    deletePlan
} from "./services/plan-services.js";

import {
    createTask,
    updateTask,
    deleteTask
} from "./services/task-services.js";

import mongoose from "mongoose";
import assert from "node:assert/strict";
import Plan from "./models/plan.js";
import Task from "./models/task.js";

const runTests = async () => {
    await connectDB();

    let testPlan = null;
    let secondPlan = null;
    let thirdPlan = null;
    let defaultPlan = null;

    const createdTaskIds = [];

    try {
        // TEST 1: Get or create the main test Plan
        testPlan = await Plan.findOne({
            title: "TeleTask Validation Test"
        });

        if (!testPlan) {
            const planResult = await createPlan({
                title: "TeleTask Validation Test",
                goal: "Test Task and Plan validation",
                status: "active",
                startDate: new Date("2026-12-04"),
                endDate: new Date("2026-12-15")
            });

            assert.ok(planResult.plan, planResult.message);
            testPlan = planResult.plan;
        }

        testPlan = await Plan.findByIdAndUpdate(
            testPlan._id,
            {
                startDate: new Date("2026-12-04"),
                endDate: new Date("2026-12-15")
            },
            { returnDocument: "after" }
        );

        console.log("TEST 1 PASSED: Plan available.");

        // TEST 2: Create four valid Tasks
        const validTasks = [
            {
                title: "Design database schemas",
                startAt: "2026-12-04",
                dueAt: "2026-12-06"
            },
            {
                title: "Build Task service",
                startAt: "2026-12-06",
                dueAt: "2026-12-09"
            },
            {
                title: "Build Plan service",
                startAt: "2026-12-09",
                dueAt: "2026-12-11"
            },
            {
                title: "Implement validation",
                startAt: "2026-12-11",
                dueAt: "2026-12-14"
            }
        ];

        for (const taskData of validTasks) {
            const result = await createTask({
                ...taskData,
                plan: testPlan._id.toString()
            });

            assert.ok(result.task, result.message);
            createdTaskIds.push(result.task._id);
        }

        console.log("TEST 2 PASSED: Four valid Tasks created.");

        // TEST 3: Reject invalid Task dates
        const invalidTasks = [
            {
                title: "Task starts too early",
                startAt: "2026-12-02",
                dueAt: "2026-12-06",
                expectedMessage: "Task start date cannot be earlier"
            },
            {
                title: "Task ends too late",
                startAt: "2026-12-12",
                dueAt: "2026-12-17",
                expectedMessage: "Task due date cannot be later"
            },
            {
                title: "Task start after due",
                startAt: "2026-12-10",
                dueAt: "2026-12-08",
                expectedMessage: "Task start date must be earlier"
            },
            {
                title: "Task with invalid date",
                startAt: "not-a-date",
                dueAt: "2026-12-12",
                expectedMessage: "Invalid task start date"
            }
        ];

        for (const testCase of invalidTasks) {
            const result = await createTask({
                title: testCase.title,
                startAt: testCase.startAt,
                dueAt: testCase.dueAt,
                plan: testPlan._id.toString()
            });

            assert.equal(result.task, undefined);

            assert.ok(
                result.message.includes(testCase.expectedMessage),
                `Unexpected result for: ${testCase.title}`
            );
        }

        console.log("TEST 3 PASSED: Invalid Task dates rejected.");

        // TEST 4: Reject Plan end date conflicting with Tasks
        const invalidEndUpdate = await updatePlan(
            testPlan._id.toString(),
            { endDate: "2026-12-10" }
        );

        assert.equal(invalidEndUpdate.plan, undefined);
        assert.ok(
            invalidEndUpdate.message.includes(
                "Plan end date cannot be earlier"
            )
        );

        console.log("TEST 4 PASSED: Invalid Plan end date rejected.");

        // TEST 5: Reject Plan start date conflicting with Tasks
        const invalidStartUpdate = await updatePlan(
            testPlan._id.toString(),
            { startDate: "2026-12-07" }
        );

        assert.equal(invalidStartUpdate.plan, undefined);
        assert.ok(
            invalidStartUpdate.message.includes(
                "Plan start date cannot be later"
            )
        );

        console.log("TEST 5 PASSED: Invalid Plan start date rejected.");

        // TEST 6: Accept a valid Plan date extension
        const validPlanUpdate = await updatePlan(
            testPlan._id.toString(),
            { endDate: "2026-12-20" }
        );

        assert.ok(validPlanUpdate.plan, validPlanUpdate.message);

        console.log("TEST 6 PASSED: Valid Plan date update accepted.");

        // TEST 7: Update Task with valid dates
        const taskToUpdate = await createTask({
            title: "Test Task Update",
            startAt: "2026-12-05",
            dueAt: "2026-12-08",
            plan: testPlan._id.toString()
        });

        assert.ok(taskToUpdate.task, taskToUpdate.message);
        createdTaskIds.push(taskToUpdate.task._id);

        const validTaskUpdate = await updateTask(
            taskToUpdate.task._id.toString(),
            {
                startAt: "2026-12-06",
                dueAt: "2026-12-10"
            }
        );

        assert.ok(validTaskUpdate.task, validTaskUpdate.message);

        assert.equal(
            new Date(validTaskUpdate.task.startAt)
                .toISOString().slice(0, 10),
            "2026-12-06"
        );

        assert.equal(
            new Date(validTaskUpdate.task.dueAt)
                .toISOString().slice(0, 10),
            "2026-12-10"
        );

        console.log("TEST 7 PASSED: Valid Task date update accepted.");

        // TEST 8: Reject invalid Task updates
        const invalidUpdateCases = [
            {
                updates: { completedAt: new Date() },
                expectedMessage: "Invalid fields"
            },
            {
                updates: { dueAt: "2026-12-25" },
                expectedMessage: "Task due date cannot be later"
            },
            {
                updates: { startAt: "2026-12-14" },
                expectedMessage: "Task start date must be earlier"
            }
        ];

        for (const testCase of invalidUpdateCases) {
            const result = await updateTask(
                taskToUpdate.task._id.toString(),
                testCase.updates
            );

            assert.equal(result.task, undefined);

            assert.ok(
                result.message.includes(testCase.expectedMessage),
                `Unexpected result: ${result.message}`
            );
        }

        console.log("TEST 8 PASSED: Invalid Task updates rejected.");

        // TEST 9: Move Task to another valid Plan
        const secondPlanResult = await createPlan({
            title: "TeleTask Second Validation Plan",
            goal: "Test Task reassignment",
            status: "active",
            startDate: new Date("2026-12-01"),
            endDate: new Date("2026-12-25")
        });

        assert.ok(secondPlanResult.plan, secondPlanResult.message);
        secondPlan = secondPlanResult.plan;

        const moveResult = await updateTask(
            taskToUpdate.task._id.toString(),
            {
                plan: secondPlan._id.toString()
            }
        );

        assert.ok(moveResult.task, moveResult.message);

        assert.equal(
            moveResult.task.plan.toString(),
            secondPlan._id.toString()
        );

        console.log("TEST 9 PASSED: Task moved to another valid Plan.");

        // TEST 10: Reject moving Task to incompatible Plan
        const thirdPlanResult = await createPlan({
            title: "TeleTask Incompatible Plan",
            goal: "Test invalid Task reassignment",
            status: "active",
            startDate: new Date("2026-12-11"),
            endDate: new Date("2026-12-25")
        });

        assert.ok(thirdPlanResult.plan, thirdPlanResult.message);
        thirdPlan = thirdPlanResult.plan;

        const invalidMoveResult = await updateTask(
            taskToUpdate.task._id.toString(),
            {
                plan: thirdPlan._id.toString()
            }
        );

        assert.equal(invalidMoveResult.task, undefined);

        assert.ok(
            invalidMoveResult.message.includes(
                "Task start date cannot be earlier"
            )
        );

        console.log("TEST 10 PASSED: Incompatible Plan reassignment rejected.");

        // TEST 11: Detach Task from its Plan
        const detachResult = await updateTask(
            taskToUpdate.task._id.toString(),
            { plan: null }
        );

        assert.ok(detachResult.task, detachResult.message);
        assert.equal(detachResult.task.plan, null);

        console.log("TEST 11 PASSED: Task detached from Plan.");

        // TEST 12: Clear Plan dates
        const clearDatesResult = await updatePlan(
            testPlan._id.toString(),
            {
                startDate: null,
                endDate: null
            }
        );

        assert.ok(clearDatesResult.plan, clearDatesResult.message);
        assert.equal(clearDatesResult.plan.startDate, null);
        assert.equal(clearDatesResult.plan.endDate, null);

        console.log("TEST 12 PASSED: Plan dates cleared.");

        // TEST 13: Reject unauthorized Task creation field
        const invalidTask = await createTask({
            title: "Test unauthorized field",
            priority: "high",
            completedAt: new Date()
        });

        assert.equal(invalidTask.task, undefined);
        assert.ok(invalidTask.message.includes("Invalid fields"));

        console.log("TEST 13 PASSED: Unauthorized Task field rejected.");

        // TEST 14: Reject invalid Task status during creation
        const invalidTaskStatus = await createTask({
            title: "Invalid Task Status",
            status: "pending"
        });

        assert.equal(invalidTaskStatus.task, undefined);
        assert.ok(
            invalidTaskStatus.message.includes("Invalid task status.")
        );

        console.log("TEST 14 PASSED: Invalid Task status rejected.");

        // TEST 15: Reject invalid Task priority during creation
        const invalidTaskPriority = await createTask({
            title: "Invalid Task Priority",
            priority: "urgent"
        });

        assert.equal(invalidTaskPriority.task, undefined);
        assert.ok(
            invalidTaskPriority.message.includes("Invalid task priority.")
        );

        console.log("TEST 15 PASSED: Invalid Task priority rejected.");

        // TEST 16: Check Task defaults
        const defaultTaskResult = await createTask({
            title: "Test Task Defaults"
        });

        assert.ok(defaultTaskResult.task, defaultTaskResult.message);
        createdTaskIds.push(defaultTaskResult.task._id);

        assert.equal(defaultTaskResult.task.status, "todo");
        assert.equal(defaultTaskResult.task.priority, "medium");

        console.log("TEST 16 PASSED: Task defaults applied.");

        // TEST 17: Reject invalid Task status during update
        const invalidTaskStatusUpdate = await updateTask(
            taskToUpdate.task._id.toString(),
            { status: "pending" }
        );

        assert.equal(invalidTaskStatusUpdate.task, undefined);
        assert.ok(
            invalidTaskStatusUpdate.message.includes("Invalid task status.")
        );

        console.log("TEST 17 PASSED: Invalid Task status update rejected.");

        // TEST 18: Reject invalid Task priority during update
        const invalidTaskPriorityUpdate = await updateTask(
            taskToUpdate.task._id.toString(),
            { priority: "urgent" }
        );

        assert.equal(invalidTaskPriorityUpdate.task, undefined);
        assert.ok(
            invalidTaskPriorityUpdate.message.includes("Invalid task priority.")
        );

        console.log("TEST 18 PASSED: Invalid Task priority update rejected.");

        // TEST 19: Confirm invalid updates did not change stored values
        const unchangedTask = await Task.findById(taskToUpdate.task._id);

        assert.equal(unchangedTask.status, "todo");
        assert.equal(unchangedTask.priority, "medium");

        console.log("TEST 19 PASSED: Invalid Task updates did not modify stored values.");

        // TEST 20: Accept valid Task status and priority updates
        const validEnumUpdate = await updateTask(
            taskToUpdate.task._id.toString(),
            {
                status: "in_progress",
                priority: "high"
            }
        );

        assert.ok(validEnumUpdate.task, validEnumUpdate.message);
        assert.equal(validEnumUpdate.task.status, "in_progress");
        assert.equal(validEnumUpdate.task.priority, "high");

        console.log("TEST 20 PASSED: Valid Task status and priority accepted.");

        // TEST 21: Reject invalid Plan status during creation
        const invalidPlanStatus = await createPlan({
            title: "Invalid Plan Status",
            status: "pending"
        });

        assert.equal(invalidPlanStatus.plan, undefined);
        assert.ok(
            invalidPlanStatus.message.includes("Invalid plan status.")
        );

        console.log("TEST 21 PASSED: Invalid Plan status rejected.");

        // TEST 22: Check default Plan status
        const defaultPlanResult = await createPlan({
            title: "Test Plan Defaults"
        });

        assert.ok(defaultPlanResult.plan, defaultPlanResult.message);
        defaultPlan = defaultPlanResult.plan;

        assert.equal(defaultPlan.status, "planned");

        console.log("TEST 22 PASSED: Plan default status applied.");

        // TEST 23: Reject invalid Plan status during update
        const invalidPlanStatusUpdate = await updatePlan(
            testPlan._id.toString(),
            { status: "pending" }
        );

        assert.equal(invalidPlanStatusUpdate.plan, undefined);
        assert.ok(
            invalidPlanStatusUpdate.message.includes("Invalid plan status.")
        );

        console.log("TEST 23 PASSED: Invalid Plan status update rejected.");

        // TEST 24: Accept valid Plan status update
        const validPlanStatusUpdate = await updatePlan(
            testPlan._id.toString(),
            { status: "completed" }
        );

        assert.ok(validPlanStatusUpdate.plan, validPlanStatusUpdate.message);
        assert.equal(validPlanStatusUpdate.plan.status, "completed");

        console.log("TEST 24 PASSED: Valid Plan status accepted.");

        console.log("\nALL TESTS PASSED.");

    } finally {
        // Clean up test Tasks first
        for (const taskId of createdTaskIds) {
            await deleteTask(taskId);
        }

        // Clean up test Plans
        if (defaultPlan) {
            await deletePlan(defaultPlan._id.toString());
        }

        if (secondPlan) {
            await deletePlan(secondPlan._id.toString());
        }

        if (thirdPlan) {
            await deletePlan(thirdPlan._id.toString());
        }

        if (testPlan) {
            await deletePlan(testPlan._id.toString());
        }

        await mongoose.disconnect();
        console.log("Test cleanup completed.");
    }
};

runTests().catch((error) => {
    console.error("TEST FAILED:", error);
    process.exitCode = 1;
});
