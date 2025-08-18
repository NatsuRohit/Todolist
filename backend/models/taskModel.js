const mongoose = require ('mongoose')

const taskSchema = new mongoose.Schema({
    name : String,
    description : String,
    tags : [String],
    priority : String,
    dueDate : Date,
    status : String
})

module.exports = mongoose.model("Task",taskSchema)