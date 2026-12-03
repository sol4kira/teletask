
import Task from "../models/task.js";
import Plan from "../models/plan.js";
import isValidObjectId from "../utils/validate-object-id.js";

// Create a new plan
const createPlan = async (planData) => {
    if (typeof planData.title !== "string"  || !planData.title.trim()) {
        return { message: "Plan needs a title." };
    }

    const plan = await Plan.create(planData);

    return {
        message: "Plan created successfully.",
        plan
    };
};

const getPlanById = async (planId) => {

    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }

    const plan = await Plan.findById(planId);

    if (!plan) {
        return { message: "Plan not found." };
    }

    return { message: "Plan retrieved successfully.", plan };
};

const getAllPlans = async (filters = {}) => {

    if (filters.plan && !isValidObjectId(filters.plan)) {
        return { message: "Invalid plan ID." };
    }

    const plans = await Plan.find(filters).sort({ createdAt: -1 });

    return {
        message: "Plans retrieved successfully.",
        count: plans.length,
        plans
    };
};

// Get all tasks belonging to a plan
const getPlanTasks = async (planId) => {

    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }

    const plan = await Plan.findById(planId);

    if (!plan) {
        return { message: "Plan not found." };
    }

    const tasks = await Task.find({ plan: planId });

    return { plan, count: tasks.length, tasks };
};

//update plan
const updatePlan = async (planId, updates) => {

    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }

    const plan = await Plan.findById(planId);

    if (!plan) {
        return { message: "Plan not found." };
    }

    if (updates.title !== undefined) {
        if (typeof updates.title !== "string" || !updates.title.trim()) {
            return { message: "Plan title must be a non-empty string." };
    }
}

    Object.assign(plan, updates);

    await plan.save();

    return { message: "Plan updated successfully.", plan };
};

// Safe Delete (if task exist plan cant be deleted.)
const deletePlan = async (planId) => {

    if (!isValidObjectId(planId)) {
        return { message: "Invalid plan ID." };
    }

    const plan = await Plan.findById(planId);

    if (!plan) {
        return { message: "Plan not found." };
    }

    const linkedTasks = await Task.exists({ plan: planId });

    if (linkedTasks) {
        return {
            message: "Cannot delete this plan because it still has tasks."
        };
    }

    await Plan.findByIdAndDelete(planId);

    return { message: "Plan deleted successfully." };
};



export { createPlan,getPlanById,getAllPlans,getPlanTasks,updatePlan,deletePlan };
