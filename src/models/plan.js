import mongoose from "mongoose";

//Allowed plan status
const PLANED_STATUS = [
    "planned",
    "active",
    "completed",
    "archived"
]

//Main plan schema
const planSchema = new mongoose.Schema(
    {
        ownerTelegramId:{
            type:String,
            required:true,
        },

        title:{
            type:String,
            required:true,
            trim:true,
        },
        goal:{
            type:String,
            default:"",
            trim:true,
        },
        startDate:{
            type:Date,
            default:null,
        },
        endDate:{
            type:Date,
            default:null,
        },
        status:{
            type:String,
            enum:PLANED_STATUS,
            default:"planned"
        },
    },
    {timestamps:true},
)

// Create and export the Plan model
const Plan = mongoose.model("plan", planSchema);

export default Plan;
