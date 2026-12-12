// Stores temporary task creation sessions
const taskSessions = new Map();
// Starts a new task creation session
export function startTaskCreation(ctx) {
    const userId = ctx.from.id;

    taskSessions.set(userId, {
        step: "title",
        taskData: {}
    });

    return ctx.reply("Let's create a new task. What is the task title?");
}

export default taskSessions;
