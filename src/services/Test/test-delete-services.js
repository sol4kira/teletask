
import "dotenv/config";

import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";
import assert from "node:assert/strict";

import Task from "../../models/task.js";
import Plan from "../../models/plan.js";

import { deleteTask } from "../task-services.js";
import { deletePlan } from "../plan-services.js";

const TEST_DATABASE_NAME = "test";

const testOwners = new Set();

function createTestOwner() {
    const ownerId = `test-${randomUUID()}`;
    testOwners.add(ownerId);
    return ownerId;
}

before(async () => {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is required.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const databaseName = mongoose.connection.name;

    console.log(`Connected to database: ${databaseName}`);

    if (databaseName !== TEST_DATABASE_NAME) {
        await mongoose.disconnect();

        throw new Error(
            `Tests must run against "${TEST_DATABASE_NAME}". ` +
            `Connected to "${databaseName}".`
        );
    }

    console.log("Connected to test database.");
});

after(async () => {
    if (mongoose.connection.readyState !== 1) {
        return;
    }

    const owners = [...testOwners];

    await Task.deleteMany({
        ownerTelegramId: { $in: owners }
    });

    await Plan.deleteMany({
        ownerTelegramId: { $in: owners }
    });

    await mongoose.disconnect();

    console.log("Test records cleaned up.");
});

test("deleteTask should delete an existing task", async () => {
    const ownerId = createTestOwner();

    const task = await Task.create({
        ownerTelegramId: ownerId,
        title: "Test task"
    });

    const result = await deleteTask(task._id.toString(), ownerId);

    assert.equal(
        result.message,
        "Task deleted successfully."
    );

    const deletedTask = await Task.findById(task._id);

    assert.equal(deletedTask, null);
});

test("deleteTask should not delete another owner's task", async () => {
    const actualOwner = createTestOwner();
    const differentOwner = createTestOwner();

    const task = await Task.create({
        ownerTelegramId: actualOwner,
        title: "Protected task"
    });

    const result = await deleteTask(
        task._id.toString(),
        differentOwner
    );

    assert.equal(result.message, "Task not found.");

    const existingTask = await Task.findById(task._id);

    assert.notEqual(existingTask, null);
});

test("deletePlan should refuse deletion when linked tasks exist", async () => {
    const ownerId = createTestOwner();

    const plan = await Plan.create({
        ownerTelegramId: ownerId,
        title: "Test plan"
    });

    const task = await Task.create({
        ownerTelegramId: ownerId,
        title: "Linked task",
        plan: plan._id
    });

    const result = await deletePlan(
        plan._id.toString(),
        ownerId
    );

    assert.equal(
        result.message,
        "Cannot delete this plan because it still has tasks."
    );

    const existingPlan = await Plan.findById(plan._id);
    const existingTask = await Task.findById(task._id);

    assert.notEqual(existingPlan, null);
    assert.notEqual(existingTask, null);
});

test("deletePlan should delete a plan without linked tasks", async () => {
    const ownerId = createTestOwner();

    const plan = await Plan.create({
        ownerTelegramId: ownerId,
        title: "Empty plan"
    });

    const result = await deletePlan(
        plan._id.toString(),
        ownerId
    );

    assert.equal(
        result.message,
        "Plan deleted successfully."
    );

    const deletedPlan = await Plan.findById(plan._id);

    assert.equal(deletedPlan, null);
});

test("deletePlan should not delete another owner's plan", async () => {
    const actualOwner = createTestOwner();
    const differentOwner = createTestOwner();

    const plan = await Plan.create({
        ownerTelegramId: actualOwner,
        title: "Protected plan"
    });

    const result = await deletePlan(
        plan._id.toString(),
        differentOwner
    );

    assert.equal(result.message, "Plan not found.");

    const existingPlan = await Plan.findById(plan._id);

    assert.notEqual(existingPlan, null);
});
