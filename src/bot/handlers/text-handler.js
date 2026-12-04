
import taskSessions from "./task-handler.js";
import { Markup } from "telegraf";
import { createTask } from "../../services/task-services.js";

// Handles incoming text messages
export function handleText(ctx) {
    const userId = ctx.from.id;
    const message = ctx.message.text.trim();
    const session = taskSessions.get(userId);

    if (!session) {
        return ctx.reply(
            "I can help you manage your tasks. Use /newtask to create a task."
        );
    }

    // Collect task title
    if (session.step === "title") {
        if (!message) {
            return ctx.reply("Please enter a valid task title.");
        }
        session.taskData.title = message;
        session.step = "description_choice";
        return ctx.reply(
            `Would you like to add a description?`,
            Markup.inlineKeyboard([
                [
                    Markup.button.callback("Add description", "desc_add"),
                    Markup.button.callback("Skip", "desc_skip")
                ]
            ])
        );
    }
    // Collect optional task description
    if (session.step === "description") {
        session.taskData.description = message;
        session.step = "priority_choice";
        return ctx.reply(
            `What priority should this task have?`,
            Markup.inlineKeyboard([
                [
                    Markup.button.callback("Low", "priority_low"),
                    Markup.button.callback("Medium", "priority_medium"),
                    Markup.button.callback("High", "priority_high"),
                    Markup.button.callback("Skip", "priority_skip")
                ]
            ])
        );
    }
    if (session.step === "description_choice") {
        return ctx.reply("Please select one of the buttons above.");
    }

    if (session.step === "priority_choice") {
        return ctx.reply("Please select one of the buttons above.");
    }
}

// Handles description button selections
export async function handleDescriptionChoice(ctx) {
    const userId = ctx.from.id;
    const session = taskSessions.get(userId);
    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error("Could not acknowledge description selection:", error.message);
    }

    if (!session || session.step !== "description_choice") {
        return ctx.reply(
            "This task creation session is no longer active."
        );
    }
    if (ctx.callbackQuery.data === "desc_add") {
        session.step = "description";
        return ctx.reply("Enter your task description.");
    }
    if (ctx.callbackQuery.data === "desc_skip") {
        session.taskData.description = "";
        session.step = "priority_choice";

        return ctx.reply(
            "What priority should this task have?",
            Markup.inlineKeyboard([
                [
                    Markup.button.callback("Low", "priority_low"),
                    Markup.button.callback("Medium", "priority_medium"),
                    Markup.button.callback("High", "priority_high")
                ],
                [
                    Markup.button.callback("Skip", "priority_skip")
                ]
            ])
        );
    }
}


export async function handlePriorityChoice(ctx) {
    const userId = ctx.from.id;
    const session = taskSessions.get(userId);

    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error("Could not acknowledge priority selection:", error.message);
    }

    if (!session || session.step !== "priority_choice") {
        return ctx.reply("This task creation session is no longer active.");
    }

    const selectedPriority = ctx.callbackQuery.data.replace(
        "priority_",
        ""
    );

    session.taskData.priority =
        selectedPriority === "skip" ? "medium" : selectedPriority;

    session.step = "review";

    const { title, description, priority } = session.taskData;

    return ctx.reply(
        `Please review your task:\n\n` +
        `Title: ${title}\n` +
        `Description: ${description || "Not provided"}\n` +
        `Priority: ${priority}\n` +
        `Status: todo\n\n` +
        `Would you like to save this task?`,
        Markup.inlineKeyboard([
            [
                Markup.button.callback("Confirm", "task_confirm"),
                Markup.button.callback("Cancel", "task_cancel")
            ]
        ])
    );
}

export async function handleTaskReviewChoice(ctx) {
    const userId = ctx.from.id;
    const session = taskSessions.get(userId);

    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error("Could not acknowledge task review selection:", error.message);
    }

    if (!session || session.step !== "review") {
        return ctx.reply("This task creation session is no longer active.");
    }

    const choice = ctx.callbackQuery.data;

    // Cancel task creation
    if (choice === "task_cancel") {
        taskSessions.delete(userId);

        return ctx.reply("Task creation cancelled. Nothing was saved.");
    }

    // Prevent duplicate confirmation while saving
    if (choice === "task_confirm") {
        session.step = "saving";

        try {
            const result = await createTask(session.taskData);

            if (!result.task) {
                session.step = "review";

                return ctx.reply(
                    `Could not create the task: ${result.message}\n\n` +
                    "Your task details are still available. You can try confirming again."
                );
            }

            taskSessions.delete(userId);

            return ctx.reply(
                `Task created successfully!\n\n` +
                `Title: ${result.task.title}\n` +
                `Priority: ${result.task.priority}`
            );

        } catch (error) {
            console.error("Task creation failed:", error);

            session.step = "review";

            return ctx.reply(
                "Something went wrong while saving your task. " +
                "Your details are still available. Please try confirming again."
            );
        }
    }
}

