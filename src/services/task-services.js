import Task from "../models/task.js";
import Plan from "../models/plan.js";
import isValidObjectId from "../utils/validate-object-id.js";
import isValidDate from "../utils/validate-date.js"
import isValidEnumValue from "../utils/validate-enum.js"
import {isValidTitle, isValidDescription } from "../utils/validate-text.js"


const ALLOWED_CREATE_FIELDS = [
    "title",
    "description",
    "status",
    "priority",
    "startAt",
    "dueAt",
    "plan"
];

const ALLOWED_UPDATE_FIELDS = [
    "title",
    "description",
    "status",
    "priority",
    "startAt",
    "dueAt",
    "plan"
];

const TASK_STATUS = [
    "todo",
    "in_progress",
    "completed",
    "cancelled"
];

const TASK_PRIORITIES = ["low", "medium", "high"];


//Create Task
const createTask = async(taskData, ownerTelegramId) =>{
    //verify user id
    if (
        typeof ownerTelegramId !== "string" ||
        !ownerTelegramId.trim()
    ) {
        return { message: "A valid task owner is required." };
    }

    // Create task whitelist check
    const keys = Object.keys(taskData);
    const invalidKeys = keys.filter(
        key => !ALLOWED_CREATE_FIELDS.includes(key)
    );
    if (invalidKeys.length > 0) {
        return {
            message: `Invalid fields: ${invalidKeys.join(", ")}`
        };
    }

    let planValue = null;
    if (taskData.plan !== undefined && taskData.plan !== null){
        if (!isValidObjectId(taskData.plan)) {
            return { message: "Invalid plan ID." };
        }
        planValue = await Plan.findOne({_id: taskData.plan,ownerTelegramId});
        if (!planValue) {
            return { message: "The selected plan is not available." };
        }
    }

    
    if(taskData.title !== undefined && !isValidTitle(taskData.title)){
        return {message:"Task needs a title."}
    }
    if(!isValidDescription(taskData.description)){
        return{message:"Invalid description format."}
    }

    if (
        taskData.status !== undefined &&
        !isValidEnumValue(taskData.status, TASK_STATUS)
    ) {
        return { message: "Invalid task status." };
    }
    if (
        taskData.priority !== undefined &&
        !isValidEnumValue(taskData.priority, TASK_PRIORITIES)
    ) {
        return { message: "Invalid task priority." };
    }
    // Validate Task dates
    if (taskData.startAt !== undefined && taskData.startAt !== null) {
        if (!isValidDate(taskData.startAt)) {
            return { message: "Invalid task start date." };
        }
    }
    if (taskData.dueAt !== undefined && taskData.dueAt !== null) {
        if (!isValidDate(taskData.dueAt)) {
            return { message: "Invalid task due date." };
        }
    }

    // Ensure start date is before due date
    if (taskData.startAt && taskData.dueAt) {
        const startAt = new Date(taskData.startAt);
        const dueAt = new Date(taskData.dueAt);
        if (startAt >= dueAt) {
            return {
                message: "Task start date must be earlier than its due date."
            };
        }
    }
    
    //Ensure Task respects Plan date boundaries
    if (planValue) {
        //Respect start date
        if (planValue.startDate && taskData.startAt) {
            if (new Date(taskData.startAt) < new Date(planValue.startDate)) {
                return {
                    message: "Task start date cannot be earlier than its plan start date."
                };
            }
        }
        //Respect end date
        if (planValue.endDate && taskData.dueAt) {
            if (new Date(taskData.dueAt) > new Date(planValue.endDate)) {
                return {
                    message: "Task due date cannot be later than its plan end date."
                };
            }
        }
    }

    const task = await Task.create({
        ...taskData,
        ownerTelegramId
    });
    return{message:"Task have been created successfully",task}

}

// Get a task by ID
const getTaskById = async (taskId,ownerTelegramId) => {
 //verify user id
    if (
        typeof ownerTelegramId !== "string" ||
        !ownerTelegramId.trim()
    ) {
        return { message: "A valid task owner is required." };
    }

    if (!isValidObjectId(taskId)) {
        return { message: "Invalid task ID." };
    }

    const task = await Task.findOne({_id: taskId,ownerTelegramId});

    if (!task) {
        return { message: "Task not found." };
    }

    return {
        message: "Task retrieved successfully",
        task
    };
};

// Get all tasks with optional filters
const getAllTasks = async (filters = {},ownerTelegramId) => {
     //verify user id
    if (
        typeof ownerTelegramId !== "string" ||
        !ownerTelegramId.trim()
    ) {
        return { message: "A valid task owner is required." };
    }

    if (filters.plan) {
        if (!isValidObjectId(filters.plan)) {
            return { message: "Invalid plan ID." };
        }
    }    
    const query = {ownerTelegramId};

    if (filters.status) {
        query.status = filters.status;
    }

    if (filters.priority) {
        query.priority = filters.priority;
    }

    if (filters.plan) {
        query.plan = filters.plan;
    }

    const tasks = await Task.find(query)
        .populate("plan")
        .sort({ createdAt: -1 });

    return {
        message: "Tasks retrieved successfully",
        count: tasks.length,
        tasks
    };
};

// Update an existing task
const updateTask = async (taskId, updates,ownerTelegramId) => {
     //verify user id
    if (
        typeof ownerTelegramId !== "string" ||
        !ownerTelegramId.trim()
    ) {
        return { message: "A valid task owner is required." };
    }

    const keys = Object.keys(updates);
    const invalidKeys = keys.filter(
        key => !ALLOWED_UPDATE_FIELDS.includes(key)
    );

    if (keys.length === 0) {
        return { message: "No update fields provided." };
    }

    if (invalidKeys.length > 0) {
        return {
            message: `Invalid fields: ${invalidKeys.join(", ")}`
        };
    }
    
    if(
    updates.title !== undefined &&
    !isValidTitle(updates.title)
    ){
        return {message:"Invalid title format."}
    }
    if (
        updates.description !== undefined &&
        !isValidDescription(updates.description)
    ) {
        return { message: "Invalid description format." };
    }

    if (
        updates.status !== undefined &&
        !isValidEnumValue(updates.status, TASK_STATUS)
    ) {
        return { message: "Invalid task status." };
    }
    if (
        updates.priority !== undefined &&
        !isValidEnumValue(updates.priority, TASK_PRIORITIES)
    ) {
        return { message: "Invalid task priority." };
    }

    if (!isValidObjectId(taskId)) {
        return { message: "Invalid task ID." };
    }
    const task = await Task.findOne({_id: taskId,ownerTelegramId});
    if (!task) {
        return { message: "Task not found." };
    }

    // Determine which Plan the Task will belong to
    const finalPlanId = updates.plan !== undefined ? updates.plan : task.plan?.toString();
    // Retrieve and validate the final Plan
    let planValue = null;
    if (finalPlanId !== undefined && finalPlanId !== null) {
        if (!isValidObjectId(finalPlanId)) {
            return { message: "Invalid plan ID." };
        }
        planValue = await Plan.findOne({ _id: finalPlanId, ownerTelegramId});  
        if (!planValue) {
            return { message: "The selected plan does not exist." };
        }
    }

    // Validate updated start date
    if (updates.startAt !== undefined && updates.startAt !== null) {
        if (!isValidDate(updates.startAt)) {
            return { message: "Invalid task start date." };
        }
    }

    // Validate updated due date
    if (updates.dueAt !== undefined && updates.dueAt !== null) {
        if (!isValidDate(updates.dueAt)) {
            return { message: "Invalid task due date." };
        }
    }

    // Determine the final dates after applying updates
    const finalStartAt = updates.startAt !== undefined ? updates.startAt : task.startAt;
    const finalDueAt = updates.dueAt !== undefined ? updates.dueAt : task.dueAt;

    // Validate the relationship between the final dates
    if (finalStartAt && finalDueAt) {
        if (new Date(finalStartAt) >= new Date(finalDueAt)) {
            return {
                message: "Task start date must be earlier than its due date."
            };
        }
    }

    // Ensure Task respects Plan date boundaries
    if (planValue) {
        // Respect Plan start date
        if (planValue.startDate && finalStartAt) {
            if (new Date(finalStartAt) < new Date(planValue.startDate)) {
                return {
                    message: "Task start date cannot be earlier than its plan start date."
                };
            }
        }
        // Respect Plan end date
        if (planValue.endDate && finalDueAt) {
            if (new Date(finalDueAt) > new Date(planValue.endDate)) {
                return {
                    message: "Task due date cannot be later than its plan end date."
                };
            }
        }
    }

    Object.assign(task, updates);
    await task.save();
    return {
        message: "Task updated successfully",
        task
    };
};

// Delete an existing task
const deleteTask = async (taskId,ownerTelegramId) => {
    //verify user id
    if (
        typeof ownerTelegramId !== "string" ||
        !ownerTelegramId.trim()
    ) {
        return { message: "A valid task owner is required." };
    }

    if (!isValidObjectId(taskId)) {
        return { message: "Invalid task ID." };
    }
    
    const deletedTask = await Task.findOneAndDelete({_id: taskId,ownerTelegramId});
    
    if (!deletedTask) {
        return { message: "Task not found." };
    }

    if (!task) {
        return { message: "Task not found." };
    }

    await Task.findByIdAndDelete(taskId);

    return {
        message: "Task deleted successfully."
    };
};

export {createTask,getTaskById,getAllTasks,updateTask,deleteTask}
