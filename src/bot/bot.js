import { Telegraf } from "telegraf";

export function createBot() {
    const token = process.env.TELEGRAM_BOT_TOKEN;

    if (!token) {
        throw new Error("Telegram bot token is missing.");
    }

    const bot = new Telegraf(token);

    bot.start((ctx) => {
        ctx.reply("Welcome to TeleTask! Your personal task assistant is ready.");
    });

    bot.on("text", (ctx) => {
        ctx.reply(`You said: ${ctx.message.text}`);
    });

    return bot;
}
