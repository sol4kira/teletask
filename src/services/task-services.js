import Task from "../models/task.js";
import Plan from "../models/plan.js";
import isValidObjectId from "../utils/validate-object-id.js";

//Create Task
const createTask = async(taskData) =>{

    if(typeof taskData.title !== "string"  || !taskData.title.trim()){
        return {message:"Task needs a title."}
    }

    if (taskData.plan) {
        if (!isValidObjectId(taskData.plan)) {
            return { message: "Invalid plan ID." };
        }

        const planValue = await Plan.findById(taskData.plan);
        
        if (!planValue) {
            return { message: "The selected plan is not available." };
        }
    }

    const task = await Task.create(taskData);
    return{message:"Task have been created successfully",task}

}

// Get a task by ID
const getTaskById = async (taskId) => {

    if (!isValidObjectId(taskId)) {
        return { message: "Invalid task ID." };
    }

    const task = await Task.findById(taskId);

    if (!task) {
        return { message: "Task not found." };
    }

    return {
        message: "Task retrieved successfully",
        task
    };
};

// Get all tasks with optional filters
const getAllTasks = async (filters = {}) => {
    const query = {};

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
const updateTask = async (taskId, updates) => {
    
    if (!isValidObjectId(taskId)) {
        return { message: "Invalid task ID." };
    }

    const task = await Task.findById(taskId);

    if (!task) {
        return { message: "Task not found." };
    }

    if (updates.plan) {

        if (!isValidObjectId(updates.plan)) {
            return { message: "Invalid plan ID." };
        }

        const existingPlan = await Plan.findById(updates.plan);

        if (!existingPlan) {
            return { message: "The selected plan does not exist." };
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
const deleteTask = async (taskId) => {

    if (!isValidObjectId(taskId)) {
        return { message: "Invalid task ID." };
    }
    
    const task = await Task.findById(taskId);

    if (!task) {
        return { message: "Task not found." };
    }

    await Task.findByIdAndDelete(taskId);

    return {
        message: "Task deleted successfully."
    };
};

export {createTask,getTaskById,getAllTasks,updateTask,deleteTask}
