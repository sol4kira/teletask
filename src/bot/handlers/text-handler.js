
import taskSessions from "./task-handler.js";
import { Markup } from "telegraf";
import {createTask} from "../../services/task-services.js";
import { parseTaskDate, hasExplicitTaskTime} from "../../utils/parse-task-date.js";
import {aiTaskSessions,handleAITask,handleAIClarification,handleAIEditMessage} from "./ai-task-handler.js";

const TIME_ZONE = "Africa/Addis_Ababa";
const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short"
});

const DATE_KEY_FORMAT = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

// Get a date key using Ethiopia's local calendar date.
function getEthiopiaDateKey(date) {
    const parts = DATE_KEY_FORMAT.formatToParts(date);

    const year = parts.find(part => part.type === "year").value;
    const month = parts.find(part => part.type === "month").value;
    const day = parts.find(part => part.type === "day").value;

    return `${year}-${month}-${day}`;
}

// Display a date in Ethiopia's local timezone.
function formatTaskDate(date) {
    return date ? DATE_FORMAT.format(date) : "Not provided";
}

// Ask whether the user wants to set a start date.
function askForStartDate(ctx) {
    return ctx.reply(
        "Would you like to set a start date?",
        Markup.inlineKeyboard([
            [
                Markup.button.callback("Add start date", "start_date_set"),
                Markup.button.callback("Skip", "start_date_skip")
            ]
        ])
    );
}

// Ask whether the user wants to set a due date.
function askForDueDate(ctx) {
    return ctx.reply(
        "Would you like to set a due date?",
        Markup.inlineKeyboard([
            [
                Markup.button.callback("Add due date", "due_date_set"),
                Markup.button.callback("Skip", "due_date_skip")
            ]
        ])
    );
}

// Display the collected task details before saving.
function showTaskReview(ctx, session) {
    const { title, description, priority, startAt, dueAt } =
        session.taskData;

    session.step = "review";

    return ctx.reply(
        `Please review your task:\n\n` +
        `Title: ${title}\n` +
        `Description: ${description || "Not provided"}\n` +
        `Priority: ${priority || "medium"}\n` +
        `Start: ${formatTaskDate(startAt)}\n` +
        `Due: ${formatTaskDate(dueAt)}\n` +
        `Status: todo\n\n` +
        "Would you like to save this task?",
        Markup.inlineKeyboard([
            [
                Markup.button.callback("Confirm", "task_confirm"),
                Markup.button.callback("Cancel", "task_cancel")
            ]
        ])
    );
}

// Handles incoming text messages.
export function handleText(ctx) {
    const userId = ctx.from.id;
    const message = ctx.message.text.trim();
    const session = taskSessions.get(userId);

    
    if (!session) {
        const aiSession = aiTaskSessions.get(userId);
    
        // No active AI session: start a new task interpretation.
        if (!aiSession) {
            return handleAITask(ctx, message);
        }
    
        // The AI is waiting for an answer to a clarification question.
        if (aiSession.step === "clarification") {
            return handleAIClarification(ctx, message);
        }
        if (aiSession.step === "editing") {
            return handleAIEditMessage(ctx, message);
        }
        // The AI is waiting for the user to review the task.
        if (aiSession.step === "review") {
            return ctx.reply(
                "Your task is waiting for review.\n\n" +
                "Please use Confirm or Cancel to continue."
            );
        }
    
        // Prevent messages from interfering while the task is being saved.
        if (aiSession.step === "saving") {
            return ctx.reply(
                "Your task is currently being saved. Please wait."
            );
        }
    
        // Handle unexpected session states safely.
        return ctx.reply(
            "Your task session is in an unexpected state. " +
            "Please cancel it and start again."
        );
    }


    if (session.step === "title") {
        if (!message) {
            return ctx.reply("Please enter a valid task title.");
        }

        session.taskData.title = message;
        session.step = "description_choice";

        return ctx.reply(
            "Would you like to add a description?",
            Markup.inlineKeyboard([
                [
                    Markup.button.callback("Add description", "desc_add"),
                    Markup.button.callback("Skip", "desc_skip")
                ]
            ])
        );
    }

    // Collect optional task description.
    if (session.step === "description") {
        session.taskData.description = message;
        session.step = "priority_choice";

        return ctx.reply(
            "What priority should this task have?",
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

    // Collect the start date.
    if (session.step === "start_date") {
        const startAt = parseTaskDate(message);

        if (!startAt) {
            return ctx.reply(
                "Invalid date or time.\n" +
                "Use a format such as 5 Dec 2026 or 5 Dec 2026 14:00."
            );
        }

        session.taskData.startAt = startAt;
        session.startDateHasExplicitTime =
            hasExplicitTaskTime(message);

        session.step = "due_date_choice";
        return askForDueDate(ctx);
    }

    // Collect the due date.
    if (session.step === "due_date") {
        const dueAt = parseTaskDate(message);

        if (!dueAt) {
            return ctx.reply(
                "Invalid date or time.\n" +
                "Use a format such as 5 Dec 2026 or 5 Dec 2026 14:00."
            );
        }

        const startAt = session.taskData.startAt;
        const dueDateHasExplicitTime = hasExplicitTaskTime(message);

        if (startAt) {
            const sameCalendarDay =
                getEthiopiaDateKey(startAt) ===
                getEthiopiaDateKey(dueAt);

            // Same-day date-only inputs need an explicit time.
            if (
                sameCalendarDay &&
                !session.startDateHasExplicitTime &&
                !dueDateHasExplicitTime
            ) {
                return ctx.reply(
                    "Your start date and due date are on the same day.\n\n" +
                    "Please include a time in your due date, " +
                    "for example: 5 Dec 2026 14:00."
                );
            }

            // The due date/time cannot be earlier than the start date/time.
            if (dueAt <= startAt) {
                return ctx.reply(
                    "The due date/time must be after the start date/time.\n\n" +
                    "Please enter a later due date or time."
                );
            }
        }

        session.taskData.dueAt = dueAt;
        session.dueDateHasExplicitTime = dueDateHasExplicitTime;

        return showTaskReview(ctx, session);
    }

    // The user must use buttons for these choices.
    if (
        session.step === "description_choice" ||
        session.step === "priority_choice" ||
        session.step === "start_date_choice" ||
        session.step === "due_date_choice"
    ) {
        return ctx.reply("Please select one of the buttons above.");
    }

    if (session.step === "review" || session.step === "saving") {
        return ctx.reply("Please use the Confirm or Cancel buttons.");
    }
}


// Handles description button selections.
export async function handleDescriptionChoice(ctx) {
    const userId = ctx.from.id;
    const session = taskSessions.get(userId);

    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error("Could not acknowledge description selection:", error.message);
    }

    if (!session || session.step !== "description_choice") {
        return ctx.reply("This task creation session is no longer active.");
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
                    Markup.button.callback("High", "priority_high"),
                    Markup.button.callback("Skip", "priority_skip")
                ]
            ])
        );
    }
}

// Handles priority button selections.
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
    session.step = "start_date_choice";
    return askForStartDate(ctx);
}

// Handles start-date and due-date choice buttons.
export async function handleTaskDateChoice(ctx) {
    const userId = ctx.from.id;
    const session = taskSessions.get(userId);

    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error("Could not acknowledge date selection:", error.message);
    }
    if (!session) {
        return ctx.reply("This task creation session is no longer active.");
    }

    const choice = ctx.callbackQuery.data;

    if (session.step === "start_date_choice") {
        if (choice === "start_date_set") {
            session.step = "start_date";
            return ctx.reply(
                "Enter the start date.\n\n" +
                "Examples:\n" +
                "5 Dec 2026\n" +
                "5 Dec 2026 09:00"
            );
        }

        if (choice === "start_date_skip") {
            session.taskData.startAt = null;
            session.startDateHasExplicitTime = false;
            session.step = "due_date_choice";
            return askForDueDate(ctx);
        }
    }

    if (session.step === "due_date_choice") {
        if (choice === "due_date_set") {
            session.step = "due_date";

            return ctx.reply(
                "Enter the due date.\n\n" +
                "Examples:\n" +
                "5 Dec 2026\n" +
                "5 Dec 2026 14:00"
            );
        }
        if (choice === "due_date_skip") {
            session.taskData.dueAt = null;
            session.dueDateHasExplicitTime = false;
            return showTaskReview(ctx, session);
        }
    }
    return ctx.reply("This date selection is no longer valid.");
}

// Handles task review confirmation and cancellation.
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

    // Cancel task creation.
    if (choice === "task_cancel") {
        taskSessions.delete(userId);
        return ctx.reply("Task creation cancelled. Nothing was saved.");
    }

    // Prevent duplicate confirmation while saving.
    if (choice === "task_confirm") {
        session.step = "saving";

        try {
            const result = await createTask(session.taskData,ctx.state.ownerTelegramId);
            if (!result.task) {
                session.step = "review";
                return ctx.reply(
                    `Could not create the task: ${result.message}\n\n` +
                    "Your task details are still available. " +
                    "You can try confirming again."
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
