
const mongoose = require("mongoose");

const staffSchema = new mongoose.Schema({

    // Link this staff profile to a User account
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },

    // Staff professional information
    fullName: {
        type: String,
        required: true,
        trim: true
    },

    designation: {
        type: String,
        required: true,
        trim: true
    },

    department: {
        type: String,
        required: true,
        trim: true
    },

    qualification: {
        type: String,
        required: true,
        trim: true
    },

    experience: {
        type: Number,
        required: true,
        min: 0
    },

    profilePhoto: {
        type: new mongoose.Schema({
            storageKey: { type: String, required: true },
            originalName: { type: String, required: true },
            mimeType: {
                type: String,
                enum: ["image/jpeg", "image/png", "image/webp"],
                required: true
            },
            size: {
                type: Number,
                required: true,
                min: 1,
                max: 5 * 1024 * 1024
            }
        }, { _id: false }),
        default: undefined
    }

}, { timestamps: true });

const Staff = mongoose.model("Staff", staffSchema);

module.exports = Staff;
