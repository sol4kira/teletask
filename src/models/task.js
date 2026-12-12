import mongoose from "mongoose";

//Allowed task status
const TASK_STATUS =[
    "todo",
    "in_progress",
    "completed",
    "cancelled"
];

//task priorities
const TASK_PRIORITIES =["low","medium","high"];

//Reminder information stored inside a task
const  reminderSchema = new mongoose.Schema(
    {
        channel:{
            type:String,
            enum:["telegram"],
            required:true
        },
        scheduledAt:{
            type:Date,
            required:true
        },
        status:{
            type:String,
            enum:["pending","sent","failed"],
            default:"pending"
        },
        sentAt:{
            type:Date,
            default:null
        },
    },
    {_id:false}
)

// Records changes to a task's status
const statusHistorySchema = new mongoose.Schema(
    {
        from:{
            type:String,
            enum:TASK_STATUS,
            required:true,
        },
        to:{
            type:String,
            enum:TASK_STATUS,
            required:true,
        },
        changedAt:{
            type:Date,
            default:Date.now,
        },
    },
    {_id:false}
)

//main task
const mainTaskSchema = new mongoose.Schema(
    {

        ownerTelegramId:{
            type:String,
            required:true,
        },

        title:{
            type:String,
            trim:true,
            required:true,
        },
        description:{
            type:String,
            trim:true,
            default:"",
        },
        status:{
            type:String,
            enum:TASK_STATUS,
            default:"todo"
        },
        priority:{
            type:String,
            enum:TASK_PRIORITIES,
            default:"medium",
        },
        startAt:{
            type:Date,
            default:null
        },
        dueAt:{
            type:Date,
            default:null
        },
        plan:{
            type:mongoose.Schema.Types.ObjectId,
            ref:"plan",
            default:null,
        },
        calendarEventId:{
            type:String,
            default:null,
        },
        reminders:{
            type:[reminderSchema],
            default:[]
        },
        statusHistory:{
            type:[statusHistorySchema],
            default:[]
        },
        completedAt:{
            type:Date,
            default:null
        },
    },
    {timestamps:true,}
)

// Create and export the Task model
const Task = mongoose.model("task", mainTaskSchema);

export default Task;
