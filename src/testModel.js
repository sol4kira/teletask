
import "dotenv/config";

import mongoose from "mongoose";
import { connectDB } from "./config/database.js";
import Task from "./models/task.js";
import Plan from "./models/plan.js";

async function testModels() {
    try {
        // Connect to MongoDB
        await connectDB();

        // Create a sample Plan
        const plan = await Plan.create({
            title: "Backend Development",
            goal: "Complete the TeleTask backend",
            status: "active"
        });

        // Create a Task linked to the Plan
        const task = await Task.create({
            title: "Test Mongoose models",
            description: "Verify Task and Plan relationship",
            priority: "high",
            plan: plan._id
        });

        // Retrieve Task and populate its Plan
        const result = await Task.findById(task._id).populate("plan");

        console.log("Model test successful:");
        console.log(result);

        // Delete test records
        await Task.findByIdAndDelete(task._id);
        await Plan.findByIdAndDelete(plan._id);

        console.log("Test records deleted successfully.");

    } catch (error) {
        console.error("Model test failed:", error.message);

    } finally {
        await mongoose.connection.close();
    }
}

testModels();
