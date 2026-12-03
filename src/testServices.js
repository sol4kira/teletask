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


const runTests = async () => {
    await connectDB();

    let testPlan = null;
    const createdTaskIds = [];
    let secondPlan = null;
    let thirdPlan = null;

    try {
        // Reuse the Plan from Test 1 if it exists
        testPlan = await Plan.findOne({
            title: "TeleTask Validation Test"
        });

        if (!testPlan) {
            const planResult = await createPlan({
                title: "TeleTask Validation Test",
                goal: "Test Task and Plan date validation",
                status: "active",
                startDate: new Date("2026-12-04"),
                endDate: new Date("2026-12-15")
            });

            assert.ok(planResult.plan, planResult.message);
            testPlan = planResult.plan;
        }
        // Reset Plan dates to ensure predictable test conditions
        testPlan = await Plan.findByIdAndUpdate(
            testPlan._id,
            {
                startDate: new Date("2026-12-04"),
                endDate: new Date("2026-12-15")
            },
            { returnDocument: "after" }
        );

        console.log("TEST 1 PASSED: Plan available.");
        console.log("Current Plan dates:", {
            startDate: testPlan.startDate,
            endDate: testPlan.endDate
        });
        // Four valid Tasks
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

            if (result.task) {
                createdTaskIds.push(result.task._id);
            }

            assert.ok(result.task, result.message);
        }

        console.log("TEST 2 PASSED: Four valid Tasks created.");

        // Invalid Task cases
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

            if (result.task) {
                createdTaskIds.push(result.task._id);
            }

            assert.equal(result.task, undefined);
            assert.ok(
                result.message.includes(testCase.expectedMessage),
                `Unexpected result for: ${testCase.title}`
            );

            console.log(`PASSED: ${testCase.title} rejected.`);
        }

        console.log("TEST 3 PASSED: All invalid Tasks rejected.");

        // TEST 4: Reject Plan end date that conflicts with Tasks
        const invalidEndUpdate = await updatePlan(
            testPlan._id.toString(),
            { endDate: "2026-12-10" }
        );

        assert.equal(invalidEndUpdate.plan, undefined);
        assert.ok(
            invalidEndUpdate.message.includes("Plan end date cannot be earlier")
        );

        console.log("PASSED: Plan cannot end before a linked Task's due date.");

        // TEST 5: Reject Plan start date that conflicts with Tasks
        const invalidStartUpdate = await updatePlan(
            testPlan._id.toString(),
            { startDate: "2026-12-07" }
        );

        assert.equal(invalidStartUpdate.plan, undefined);
        assert.ok(
            invalidStartUpdate.message.includes("Plan start date cannot be later")
        );

        console.log("PASSED: Plan cannot start after a linked Task's start date.");

        // TEST 6: Accept a valid Plan date extension
        const validUpdate = await updatePlan(
            testPlan._id.toString(),
            { endDate: "2026-12-20" }
        );

        assert.ok(validUpdate.plan, validUpdate.message);

        console.log("TEST 4 PASSED: Valid Plan update accepted.");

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
            new Date(validTaskUpdate.task.startAt).toISOString().slice(0, 10),
            "2026-12-06"
        );

        assert.equal(
            new Date(validTaskUpdate.task.dueAt).toISOString().slice(0, 10),
            "2026-12-10"
        );

        console.log("TEST 7 PASSED: Valid Task date update accepted.");

        // TEST 8: Reject invalid Task date updates
        const invalidUpdateCases = [
            {
                updates: { startAt: "2026-12-02" },
                expectedMessage: "Task start date cannot be earlier"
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

        console.log("TEST 8 PASSED: All invalid Task updates rejected.");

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
            {
                plan: null
            }
        );

        assert.ok(detachResult.task, detachResult.message);

        assert.equal(detachResult.task.plan, null);

        console.log("TEST 11 PASSED: Task successfully detached from Plan.");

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

        console.log("TEST 12 PASSED: Plan dates successfully cleared.");


    } finally {
        // Clean up test Tasks
        for (const taskId of createdTaskIds) {
            await deleteTask(taskId);
        }
        if (secondPlan) {
            await deletePlan(secondPlan._id.toString());
        }
        if (thirdPlan) {
            await deletePlan(thirdPlan._id.toString());
        }
        // Delete the test Plan after its Tasks are removed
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
