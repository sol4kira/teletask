import { Telegraf } from "telegraf";
import { handleText, handleDescriptionChoice, handlePriorityChoice, handleTaskDateChoice, handleTaskReviewChoice} from "./handlers/text-handler.js";
import { startTaskCreation } from "./handlers/task-handler.js";
import { handleAITaskReview ,handleAITaskEdit} from "./handlers/ai-task-handler.js";
import {userIdVerification} from "./middleware/telegram-identity.js";

export function createBot() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
        throw new Error("Telegram bot token is missing.");
    }
    const bot = new Telegraf(token);

    bot.use(userIdVerification);
    bot.telegram.setMyCommands([
    { command: "start", description: "Start TeleTask" },
    { command: "newtask", description: "Create a new task" }
]).catch(error => {
    console.error("[Telegram Commands Error]", error);
});

    bot.start((ctx) => {
        return ctx.reply("Welcome to TeleTask! Your personal task assistant is ready.");
    });
        
    bot.command("newtask", startTaskCreation);
    bot.on("text", handleText);
    bot.action(/^desc_(add|skip)$/, handleDescriptionChoice);
    bot.action(/^priority_(low|medium|high|skip)$/, handlePriorityChoice);
    bot.action(/^task_(confirm|cancel)$/, handleTaskReviewChoice);
    bot.action(/^(start_date|due_date)_(set|skip)$/,handleTaskDateChoice);
    bot.action(/^ai_task_(confirm|cancel)$/,handleAITaskReview);
    bot.action("ai_task_edit", handleAITaskEdit);
    bot.catch((error, ctx) => {
    console.error(
        `[Telegram Error] Update ${ctx.update.update_id}:`,
        error
    );
});
    return bot;
}
