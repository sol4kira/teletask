import { Telegraf } from "telegraf";
import { handleText,handleDescriptionChoice,handlePriorityChoice, handleTaskReviewChoice } from "./handlers/text-handler.js";
import { startTaskCreation } from "./handlers/task-handler.js";

export function createBot() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
        throw new Error("Telegram bot token is missing.");
    }
    const bot = new Telegraf(token);
    bot.telegram.setMyCommands([
        { command: "start", description: "Start TeleTask" },
        { command: "newtask", description: "Create a new task" }
    ]);

    bot.start((ctx) => {
        ctx.reply("Welcome to TeleTask! Your personal task assistant is ready.");
    });
    bot.command("newtask", startTaskCreation);

    bot.on("text", handleText);
    bot.action(/^desc_(add|skip)$/, handleDescriptionChoice);
    bot.action(/^priority_(low|medium|high|skip)$/, handlePriorityChoice);
    bot.action(/^task_(confirm|cancel)$/, handleTaskReviewChoice);
    return bot;
}
