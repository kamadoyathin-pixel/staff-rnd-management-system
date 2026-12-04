require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

async function createAdmin() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const existingAdmin = await User.findOne({
            role: "admin"
        });

        if (existingAdmin) {
            console.log("Admin account already exists!");
            return;
        }

        const passwordHash = await bcrypt.hash(
            process.env.ADMIN_PASSWORD,
            12
        );

        const admin = new User({
            uid: process.env.ADMIN_UID,
            email: process.env.ADMIN_EMAIL,
            passwordHash,
            role: "admin"
        });

        await admin.save();

        console.log("Admin account created successfully!");

    } catch (error) {
        console.log("Admin creation failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createAdmin();