import { Markup } from "telegraf";
import { createTask } from "../../services/task-services.js";
import { createTaskInterpreter } from "../../ai/task-interpreter.js";
import { createAIProvider } from "../../config/ai-provider.js";
import {
    validateTaskInterpretation,
    validateTaskEdit
} from "../../ai/task-validator.js";
import { logStage } from "../../utils/logger.js";

const TIME_ZONE = "Africa/Addis_Ababa";

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short"
});

const VALID_SCHEDULE_TYPES = [
    "scheduled",
    "deadline",
    "unscheduled",
    "undecided"
];

function formatTaskDate(date) {
    if (!date) {
        return "Not provided";
    }

    const parsedDate = new Date(date);

    return Number.isNaN(parsedDate.getTime())
        ? "Not provided"
        : DATE_FORMAT.format(parsedDate);
}

function formatScheduleType(scheduleType) {
    const labels = {
        scheduled: "Scheduled",
        deadline: "Deadline only",
        unscheduled: "Unscheduled",
        undecided: "Not decided"
    };

    return labels[scheduleType] || "Not decided";
}

function normalizeScheduleType(task) {
    if (task.startAt) {
        return "scheduled";
    }

    if (task.dueAt) {
        return "deadline";
    }

    if (VALID_SCHEDULE_TYPES.includes(task.scheduleType)) {
        return task.scheduleType;
    }

    return "unscheduled";
}

function mergeClarificationDraft(previousDraft, incomingTask) {
    if (!previousDraft) {
        return {
            ...incomingTask,
            scheduleType: normalizeScheduleType(incomingTask)
        };
    }

    const mergedTask = {};

    for (const field of [
        "title",
        "description",
        "priority",
        "startAt",
        "dueAt"
    ]) {
        const incomingValue = incomingTask[field];

        mergedTask[field] =
            incomingValue !== null && incomingValue !== undefined
                ? incomingValue
                : previousDraft[field] ?? null;
    }

    const hasNewStartDate =
        incomingTask.startAt !== null &&
        incomingTask.startAt !== undefined;

    const hasNewDueDate =
        incomingTask.dueAt !== null &&
        incomingTask.dueAt !== undefined;

    const incomingScheduleType =
        VALID_SCHEDULE_TYPES.includes(incomingTask.scheduleType)
            ? incomingTask.scheduleType
            : previousDraft.scheduleType;

    if (hasNewStartDate || hasNewDueDate) {
        mergedTask.scheduleType = normalizeScheduleType({
            ...mergedTask,
            scheduleType: incomingScheduleType
        });
    } else {
        mergedTask.scheduleType =
            incomingScheduleType ?? previousDraft.scheduleType ?? "unscheduled";
    }

    return mergedTask;
}

function showTaskPreview(ctx, task) {
    return ctx.reply(
        `Please review your task:\n\n` +
        `Title: ${task.title}\n` +
        `Description: ${task.description || "Not provided"}\n` +
        `Priority: ${task.priority}\n` +
        `Schedule: ${formatScheduleType(task.scheduleType)}\n` +
        `Start: ${formatTaskDate(task.startAt)}\n` +
        `Due: ${formatTaskDate(task.dueAt)}\n\n` +
        "Would you like to save this task?",
        Markup.inlineKeyboard([
            [
                Markup.button.callback("Confirm", "ai_task_confirm"),
                Markup.button.callback("Edit", "ai_task_edit"),
                Markup.button.callback("Cancel", "ai_task_cancel")
            ]
        ])
    );
}

const provider = createAIProvider();
const interpreter = createTaskInterpreter(provider);

export const aiTaskSessions = new Map();

export async function handleAITask(
    ctx,
    message,
    conversationHistory = [],
    previousDraft = null
) {
    const userId = ctx.from.id;
    const requestStartedAt = Date.now();

    logStage("AI Handler", {
        event: "Message received"
    });

    try {
        await ctx.sendChatAction("typing");

        logStage("AI Interpreter", {
            event: "Interpretation started"
        });

        const interpretation = await interpreter.interpretTaskMessage({
            message,
            referenceTime: new Date().toISOString(),
            timeZone: TIME_ZONE,
            conversationHistory,
            previousDraft
        });

        console.log(
            "[AI INTERPRETATION]",
            JSON.stringify(interpretation, null, 2)
        );

        logStage("AI Interpreter", {
            event: "Interpretation completed",
            durationMs: Date.now() - requestStartedAt
        });

        const validation =
            validateTaskInterpretation(interpretation);

        logStage("Task Validator", {
            event: "Validation completed",
            valid: validation.valid
        });

        if (!validation.valid) {
            console.error(
                "Invalid AI task interpretation:",
                validation.errors
            );

            return ctx.reply(
                "I couldn't safely understand that task. Please try describing it differently."
            );
        }

        const { status } = interpretation;

        // Preserve collected information when the user answers a clarification.
        const task = mergeClarificationDraft(
            previousDraft,
            interpretation.task
        );

        const mergedInterpretation = {
            ...interpretation,
            task
        };

        const mergedValidation =
            validateTaskInterpretation(mergedInterpretation);

        if (!mergedValidation.valid) {
            console.error(
                "Invalid merged task interpretation:",
                mergedValidation.errors
            );

            return ctx.reply(
                "I couldn't safely update the task details. Please try explaining that again."
            );
        }

        if (status === "needs_clarification") {
            const updatedHistory = [
                ...conversationHistory,
                { role: "user", content: message },
                {
                    role: "assistant",
                    content: interpretation.clarificationQuestion
                }
            ];

            aiTaskSessions.set(userId, {
                step: "clarification",
                taskDraft: task,
                conversationHistory: updatedHistory
            });

            logStage("AI Handler", {
                event: "Clarification requested",
                reason: interpretation.clarificationReason
            });

            return ctx.reply(
                interpretation.clarificationQuestion
            );
        }

        const taskData = {
            title: task.title,
            description: task.description ?? "",
            priority: task.priority,
            startAt: task.startAt ? new Date(task.startAt) : null,
            dueAt: task.dueAt ? new Date(task.dueAt) : null
        };

        const scheduleType = normalizeScheduleType({
            ...taskData,
            scheduleType: task.scheduleType
        });

        const reviewHistory = [
            ...conversationHistory,
            { role: "user", content: message },
            {
                role: "assistant",
                content: `Current task draft: ${JSON.stringify({
                    ...taskData,
                    scheduleType
                })}`
            }
        ];

        aiTaskSessions.set(userId, {
            step: "review",
            taskData,
            scheduleType,
            conversationHistory: reviewHistory
        });

        logStage("AI Handler", {
            event: "Review session created"
        });

        return showTaskPreview(ctx, {
            ...taskData,
            scheduleType
        });

    } catch (error) {
        console.error("AI task interpretation failed:", error);

        logStage("AI Handler", {
            event: "Request failed",
            durationMs: Date.now() - requestStartedAt,
            error: error.message
        });

        return ctx.reply(
            "I couldn't process that task right now. Please try again."
        );
    }
}

export async function handleAIClarification(ctx, answer) {
    const userId = ctx.from.id;
    const session = aiTaskSessions.get(userId);

    if (!session || session.step !== "clarification") {
        return false;
    }

    logStage("AI Handler", {
        event: "Clarification answer received"
    });

    await handleAITask(
        ctx,
        answer,
        session.conversationHistory,
        session.taskDraft
    );

    return true;
}

export async function handleAITaskEdit(ctx) {
    const userId = ctx.from.id;
    const session = aiTaskSessions.get(userId);

    await ctx.answerCbQuery();

    if (!session || session.step !== "review") {
        return ctx.reply("No task is waiting for editing.");
    }

    session.step = "editing";

    return ctx.reply(
        "What would you like to change?\n\n" +
        "You can update the title, description, priority, start date, or due date.\n\n" +
        'Example: "Change the title to Study Java and set priority to high."\n\n' +
        "I'll show you the updated task before saving."
    );
}

export const handleAIEditMessage = async (ctx, message) => {
    const userId = ctx.from.id;
    const session = aiTaskSessions.get(userId);

    if (!session || session.step !== "editing") {
        return ctx.reply("There is no active task edit.");
    }

    try {
        await ctx.sendChatAction("typing");

        const currentTask = {
            ...session.taskData,
            scheduleType: session.scheduleType
        };

        const edit = await interpreter.interpretTaskEdit({
            message,
            currentTask,
            referenceTime: new Date().toISOString(),
            timeZone: TIME_ZONE,
            conversationHistory: session.conversationHistory
        });

        const editValidation = validateTaskEdit(edit);

        if (!editValidation.valid) {
            logStage("AI task edit validation failed", editValidation.errors);

            return ctx.reply(
                "I couldn't understand that change correctly. Please describe it again."
            );
        }

        session.conversationHistory.push({
            role: "user",
            content: message
        });

        session.conversationHistory.push({
            role: "assistant",
            content: JSON.stringify(edit)
        });

        if (edit.status === "needs_clarification") {
            return ctx.reply(edit.clarificationQuestion);
        }

        const updatedTask = { ...session.taskData };

        for (const field of edit.changedFields) {
            const value = edit.changes[field];

            if (field === "scheduleType") {
                // The final schedule type is derived from the resulting dates below.
                continue;
            }

            if (field === "startAt" || field === "dueAt") {
                updatedTask[field] =
                    value === null ? null : new Date(value);
                continue;
            }

            if (field === "description") {
                updatedTask[field] = value ?? "";
                continue;
            }

            updatedTask[field] = value;
        }

        const updatedScheduleType = normalizeScheduleType({
            ...updatedTask,
            scheduleType: session.scheduleType
        });

        const completeTask = {
            ...updatedTask,
            scheduleType: updatedScheduleType,
            startAt: updatedTask.startAt?.toISOString?.() ?? null,
            dueAt: updatedTask.dueAt?.toISOString?.() ?? null
        };

        const taskValidation = validateTaskInterpretation({
            status: "ready",
            task: completeTask,
            clarificationQuestion: null,
            clarificationReason: null
        });

        if (!taskValidation.valid) {
            logStage("Merged task validation failed", taskValidation.errors);

            return ctx.reply(
                "That change would make the task dates inconsistent. Your current task has not been changed. Please try a different date."
            );
        }

        session.taskData = updatedTask;
        session.scheduleType = updatedScheduleType;
        session.step = "review";

        logStage("AI Handler", {
            event: "Task edit applied",
            changedFields: edit.changedFields,
            scheduleType: updatedScheduleType
        });

        return showTaskPreview(ctx, {
            ...session.taskData,
            scheduleType: session.scheduleType
        });

    } catch (error) {
        logStage("AI task edit failed", error.message);

        return ctx.reply(
            "I couldn't process that edit right now. Your existing task has not been changed."
        );
    }
};

export async function handleAITaskReview(ctx) {
    const userId = ctx.from.id;
    const session = aiTaskSessions.get(userId);

    try {
        await ctx.answerCbQuery();
    } catch (error) {
        console.error(
            "Could not acknowledge AI task selection:",
            error.message
        );
    }

    if (!session || session.step !== "review") {
        return ctx.reply(
            "This AI task session is no longer active."
        );
    }

    const choice = ctx.callbackQuery.data;

    if (choice === "ai_task_cancel") {
        aiTaskSessions.delete(userId);

        logStage("AI Handler", {
            event: "Task creation cancelled"
        });

        return ctx.reply(
            "Task creation cancelled. Nothing was saved."
        );
    }

    if (choice === "ai_task_confirm") {
        session.step = "saving";

        try {
            const result = await createTask(session.taskData,ctx.state.ownerTelegramId);

            if (!result.task) {
                session.step = "review";

                return ctx.reply(
                    `Could not create the task: ${result.message}`
                );
            }

            aiTaskSessions.delete(userId);

            logStage("AI Handler", {
                event: "Task created successfully"
            });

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
};