
import mongoose from "mongoose";
import { connectDB } from "../config/database.js";
import Task from "../models/task.js";
import Plan from "../models/plan.js";

const isApplyMode = process.argv.includes("--apply");
const ownerTelegramId = process.env.TELEGRAM_OWNER_ID;

const missingOwnerFilter = {
    $or: [
        { ownerTelegramId: { $exists: false } },
        { ownerTelegramId: null },
        { ownerTelegramId: "" },
    ],
};

async function migrateOwners() {
    if (!ownerTelegramId || !/^\d+$/.test(ownerTelegramId)) {
        throw new Error(
            "Set a valid numeric TELEGRAM_OWNER_ID in your environment."
        );
    }

    await connectDB();

    console.log(`Database: ${mongoose.connection.name}`);
    console.log(`Mode: ${isApplyMode ? "APPLY" : "DRY RUN"}`);

    const taskCount = await Task.countDocuments(missingOwnerFilter);
    const planCount = await Plan.countDocuments(missingOwnerFilter);

    console.log("\nMigration preview:");
    console.log(`Tasks missing owner: ${taskCount}`);
    console.log(`Plans missing owner: ${planCount}`);

    if (!isApplyMode) {
        console.log("\nDry run completed. No documents were changed.");
        console.log("Run with --apply to perform the migration.");
        return;
    }

    const taskResult = await Task.updateMany(
        missingOwnerFilter,
        { $set: { ownerTelegramId } },
        { runValidators: true }
    );

    const planResult = await Plan.updateMany(
        missingOwnerFilter,
        { $set: { ownerTelegramId } },
        { runValidators: true }
    );

    console.log("\nMigration results:");
    console.log(
        `Tasks updated: ${taskResult.modifiedCount}`
    );
    console.log(
        `Plans updated: ${planResult.modifiedCount}`
    );

    const remainingTasks = await Task.countDocuments(missingOwnerFilter);
    const remainingPlans = await Plan.countDocuments(missingOwnerFilter);

    console.log("\nVerification:");
    console.log(`Tasks still missing owner: ${remainingTasks}`);
    console.log(`Plans still missing owner: ${remainingPlans}`);
}

migrateOwners()
    .catch((error) => {
        console.error("Migration failed:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });
