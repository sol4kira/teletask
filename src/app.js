import "dotenv/config";

import express from "express";
import { createBot } from "./bot/bot.js";
import { connectDB } from "./config/database.js";

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "success",
        message: "TeleTask server is running."
    });
});

// Initialize Telegram bot
const bot = createBot();

async function startServer() {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`TeleTask server running on port ${PORT}`);
        });

        await bot.launch();

        console.log("Telegram bot started successfully.");
    } catch (error) {
        console.error("Failed to start TeleTask:", error);
        process.exit(1);
    }
}

startServer();