
import { Markup } from "telegraf";
import { createTask } from "../../services/task-services.js";
import { createTaskInterpreter } from "../../ai/task-interpreter.js";
import { createGeminiProvider } from "../../ai/gemini-provider.js";
import { validateTaskDraft } from "../../ai/task-validator.js";

const TIME_ZONE = "Africa/Addis_Ababa";
const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short"
});

// Convert an ISO timestamp into readable Ethiopia local time.
function formatTaskDate(date) {
    return date ? DATE_FORMAT.format(new Date(date)) : "Not provided";
}   

// Initialize Gemini and the interpreter once.
const provider = createGeminiProvider();
const interpreter = createTaskInterpreter(provider);

// Store AI task conversations separately from manual sessions.
export const aiTaskSessions = new Map();

// Display the extracted task before saving.
function showTaskPreview(ctx, draft) {
    return ctx.reply(
        `Please review your task:\n\n` +
        `Title: ${draft.title}\n` +
        `Description: ${draft.description || "Not provided"}\n` +
        `Priority: ${draft.priority}\n` +
        `Start: ${formatTaskDate(draft.startAt)}\n` +
        `Due: ${formatTaskDate(draft.dueAt)}\n\n` +
        "Would you like to save this task?",
        Markup.inlineKeyboard([
            [
                Markup.button.callback("Confirm", "ai_task_confirm"),
                Markup.button.callback("Cancel", "ai_task_cancel")
            ]
        ])
    );
}

// Interpret a natural-language message.
export async function handleAITask(ctx, message) {
    const userId = ctx.from.id;

    try {
        const draft = await interpreter.interpretTaskMessage({
            message,
            referenceTime: new Date().toISOString(),
            timeZone: TIME_ZONE
        });

        const validation = validateTaskDraft(draft);

        if (!validation.valid) {
            console.error("Invalid AI task draft:", validation.errors);
            return ctx.reply(
                "I couldn't safely understand that task. Please try describing it differently."
            );
        }

        if (draft.needsClarification) {
            aiTaskSessions.set(userId, {
                step: "clarification",
                originalMessage: message
            });

            return ctx.reply(draft.clarificationQuestion);
        }

        aiTaskSessions.set(userId, {
            step: "review",
            taskData: {
                ...draft,
                startAt: draft.startAt ? new Date(draft.startAt) : null,
                dueAt: draft.dueAt ? new Date(draft.dueAt) : null
            }
        });

        return showTaskPreview(ctx, draft);
    } catch (error) {
        console.error("AI task interpretation failed:", error);

        return ctx.reply(
            "I couldn't process that task right now. Please try again."
        );
    }
}

// Handle clarification answers.
export async function handleAIClarification(ctx, answer) {
    const userId = ctx.from.id;
    const session = aiTaskSessions.get(userId);

    if (!session || session.step !== "clarification") {
        return false;
    }

    aiTaskSessions.delete(userId);

    const combinedMessage =
        `${session.originalMessage}\nAdditional information: ${answer}`;

    await handleAITask(ctx, combinedMessage);
    return true;
}

// Handle confirmation and cancellation.
export async function handleAITaskReview(ctx) {
    const userId = ctx.from.id;
    const session = aiTaskSessions.get(userId);

    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error("Could not acknowledge AI task selection:", error.message);
    }

    if (!session || session.step !== "review") {
        return ctx.reply("This AI task session is no longer active.");
    }

    const choice = ctx.callbackQuery.data;

    if (choice === "ai_task_cancel") {
        aiTaskSessions.delete(userId);
        return ctx.reply("Task creation cancelled. Nothing was saved.");
    }

    if (choice === "ai_task_confirm") {
        session.step = "saving";

        try {
            const result = await createTask(session.taskData);

            if (!result.task) {
                session.step = "review";
                return ctx.reply(
                    `Could not create the task: ${result.message}`
                );
            }

            aiTaskSessions.delete(userId);

            return ctx.reply(
                `Task created successfully!\n\n` +
                `Title: ${result.task.title}\n` +
                `Priority: ${result.task.priority}`
            );
        } catch (error) {
            console.error("AI task saving failed:", error);
            session.step = "review";

            return ctx.reply(
                "Something went wrong while saving. You can try confirming again."
            );
        }
    }
}
