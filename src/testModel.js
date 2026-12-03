import { connectDB } from "./config/database.js";
import { createPlan,getPlanById,getAllPlans,getPlanTasks,updatePlan,deletePlan} from "./services/plan-services.js";

const runTest = async () => {
    try {
        await connectDB();

        const result = await getPlanTasks("6b113fcfa30a37a02a32a68f");

        console.log(result);
    } catch (error) {
        console.error(error.message);
    } finally {
        process.exit();
    }
};

runTest();