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

        const passwordHash = await bcrypt.hash("Admin@123", 12);

        const admin = new User({
            uid: "ADMIN001",
            email: "admin@example.com",
            passwordHash: passwordHash,
            role: "admin"
        });

        await admin.save();

        console.log("Admin account created successfully!");

    } catch (error) {
        console.log(error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createAdmin();