
import Task from "../models/task.js";
import Plan from "../models/plan.js";
import isValidObjectId from "../utils/validate-object-id.js";
import isValidDate from "../utils/validate-date.js";
import isValidEnumValue from "../utils/validate-enum.js";
import {isValidTitle, isValidDescription } from "../utils/validate-text.js"

const ALLOWED_CREATE_FIELDS = [
    "title",
    "goal",
    "startDate",
    "endDate",
    "status"
];

const ALLOWED_UPDATE_FIELDS = [
    "title",
    "goal",
    "startDate",
    "endDate",
    "status"
];

const PLANNED_STATUSES = [
    "planned",
    "active",
    "completed",
    "archived"
]

// Create a new plan
const createPlan = async (planData,ownerTelegramId) => {
    if (
        typeof ownerTelegramId !== "string" ||
        ownerTelegramId.trim() === ""
    ) {
        return { message: "Valid owner ID is required." };
    }
    const keys = Object.keys(planData);
    const invalidKeys = keys.filter(
        key => !ALLOWED_CREATE_FIELDS.includes(key)
    );
    if (invalidKeys.length > 0) {
        return {
            message: `Invalid fields: ${invalidKeys.join(", ")}`
        };
    }

    if (!isValidTitle(planData.title)) {
        return { message: "Plan needs a title." };
    }
    if (!isValidDescription(planData.goal)) {
        return { message: "Invalid goal format." };
    }

    if (
        planData.status !== undefined &&
        !isValidEnumValue(planData.status, PLANNED_STATUSES)
    ) {
        return { message: "Invalid plan status." };
    }


    // Validate Plan start date
    if (planData.startDate !== undefined && planData.startDate !== null) {
        if (!isValidDate(planData.startDate)) {
            return { message: "Invalid plan start date." };
        }
    }

    // Validate Plan end date
    if (planData.endDate !== undefined && planData.endDate !== null) {
        if (!isValidDate(planData.endDate)) {
            return { message: "Invalid plan end date." };
        }
    }

    // Ensure start date is before end date
    if (planData.startDate && planData.endDate) {
        const startDate = new Date(planData.startDate);
        const endDate = new Date(planData.endDate);

        if (startDate >= endDate) {
            return {
                message: "Plan start date must be earlier than its end date."
            };
        }
    }

    const plan = await Plan.create({...planData,ownerTelegramId});

    return {
        message: "Plan created successfully.",
        plan
    };
};

const getPlanById = async (planId,ownerTelegramId) => {
    if (
        typeof ownerTelegramId !== "string" ||
        ownerTelegramId.trim() === ""
    ) {
        return { message: "Valid owner ID is required." };
    }
    
    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }

    const plan = await Plan.findOne({_id: planId,ownerTelegramId});

    if (!plan) {
        return { message: "Plan not found." };
    }

    return { message: "Plan retrieved successfully.", plan };
};

// Get all tasks belonging to a plan
const getAllPlans = async (filters = {}, ownerTelegramId) => {

    if (
        typeof ownerTelegramId !== "string" ||
        ownerTelegramId.trim() === ""
    ) {
        return { message: "Valid owner ID is required." };
    }

    const query = { ownerTelegramId };

    if (filters.status !== undefined) {
        if (!isValidEnumValue(filters.status, PLANNED_STATUSES)) {
            return { message: "Invalid plan status." };
        }

        query.status = filters.status;
    }

    const plans = await Plan.find(query).sort({ createdAt: -1 });

    return {
        message: "Plans retrieved successfully.",
        count: plans.length,
        plans
    };
};

const getPlanTasks = async (planId, ownerTelegramId) => {
    if (
        typeof ownerTelegramId !== "string" ||
        ownerTelegramId.trim() === ""
    ) {
        return { message: "Valid owner ID is required." };
    }

    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }

    const plan = await Plan.findOne({
        _id: planId,
        ownerTelegramId
    });

    if (!plan) {
        return { message: "Plan not found." };
    }

    const tasks = await Task.find({
        plan: planId,
        ownerTelegramId
    });

    return {
        message: "Plan tasks retrieved successfully.",
        plan,
        count: tasks.length,
        tasks
    };
};

//update plan
const updatePlan = async (planId, updates,ownerTelegramId) => {
    if (
        typeof ownerTelegramId !== "string" ||
        ownerTelegramId.trim() === ""
    ) {
        return { message: "Valid owner ID is required." };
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

    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }
    const plan = await Plan.findOne({_id:planId,ownerTelegramId});
    if (!plan) {
        return { message: "Plan not found." };
    }

    if (updates.title !== undefined && !isValidTitle(updates.title)) {
    return { message: "Invalid title format." };
    }
    if (
        updates.goal !== undefined &&
        !isValidDescription(updates.goal)
    ) {
        return { message: "Invalid goal format." };
    }

    if (
        updates.status !== undefined &&
        !isValidEnumValue(updates.status, PLANNED_STATUSES  )
    ) {
        return { message: "Invalid plan status." };
    }

    // Validate updated start date
    if (updates.startDate !== undefined && updates.startDate !== null) {
        if (!isValidDate(updates.startDate)) {
            return { message: "Invalid plan start date." };
        }
    }

    // Validate updated end date
    if (updates.endDate !== undefined && updates.endDate !== null) {
        if (!isValidDate(updates.endDate)) {
            return { message: "Invalid plan end date." };
        }
    }

    // Determine the final dates after applying updates
    const finalStartDate = updates.startDate !== undefined ? updates.startDate : plan.startDate;
    const finalEndDate = updates.endDate !== undefined ? updates.endDate : plan.endDate;
    
    // Ensure start date is before end date
    if (finalStartDate && finalEndDate) {
        if (new Date(finalStartDate) >= new Date(finalEndDate)) {
            return {
                message: "Plan start date must be earlier than its end date."
            };
        }
    }

    // Check whether any Task starts before the Plan
    if (finalStartDate) {
        const conflictingTask = await Task.findOne({
            plan: planId,
            ownerTelegramId,
            startAt: { $lt: new Date(finalStartDate) }
        });
        if (conflictingTask) {
            return {
                message: "Plan start date cannot be later than a linked task's start date."
            };
        }
    }

    // Check whether any Task ends after the Plan
    if (finalEndDate) {
        const conflictingTask = await Task.findOne({
            plan: planId,
            ownerTelegramId,
            dueAt: { $gt: new Date(finalEndDate) }
        });
        if (conflictingTask) {
            return {
                message: "Plan end date cannot be earlier than a linked task's due date."
            };
        }
    }

    Object.assign(plan, updates);

    await plan.save();

    return { message: "Plan updated successfully.", plan };
};

// Safe Delete (if task exist plan cant be deleted.)
const deletePlan = async (planId,ownerTelegramId) => {
    if (
        typeof ownerTelegramId !== "string" ||
        ownerTelegramId.trim() === ""
    ) {
        return { message: "Valid owner ID is required." };
    }
    
    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }
    const plan = await Plan.findOne({_id:planId,ownerTelegramId});

    if (!plan) {
        return { message: "Plan not found." };
    }
    
    const linkedTasks = await Task.exists({
        plan: planId,
        ownerTelegramId
    });

    if (linkedTasks) {
        return {
            message: "Cannot delete this plan because it still has tasks."
        };
    }
    await Plan.findOneAndDelete({_id: planId,ownerTelegramId});

    return { message: "Plan deleted successfully." };
};



export { createPlan,getPlanById,getAllPlans,getPlanTasks,updatePlan,deletePlan };
