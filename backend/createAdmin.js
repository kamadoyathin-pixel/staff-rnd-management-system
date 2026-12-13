
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("./models/User");
const Staff = require("./models/Staff");

async function createAdmin() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB Connected Successfully!");

        const {
            ADMIN_FACULTY_ID,
            ADMIN_EMAIL,
            ADMIN_PASSWORD,
            ADMIN_FULL_NAME,
            ADMIN_DESIGNATION,
            ADMIN_DEPARTMENT,
            ADMIN_QUALIFICATION,
            ADMIN_EXPERIENCE
        } = process.env;

        // Check whether an admin account already exists
        let admin = await User.findOne({ role: "admin" });

        // Create the admin account if it doesn't exist
        if (!admin) {
            if (
                !ADMIN_FACULTY_ID ||
                !ADMIN_EMAIL ||
                !ADMIN_PASSWORD
            ) {
                throw new Error(
                    "Admin faculty ID, email and password are required"
                );
            }

            const passwordHash = await bcrypt.hash(
                ADMIN_PASSWORD,
                12
            );

            admin = await User.create({
                facultyId: ADMIN_FACULTY_ID,
                email: ADMIN_EMAIL,
                passwordHash,
                role: "admin"
            });

            console.log("Admin account created successfully!");
        } else {
            console.log("Admin account already exists!");
        }

        // Check whether the admin has a Staff profile
        let adminStaff = await Staff.findOne({
            user: admin._id
        });

        // Create the linked Staff profile if missing
        if (!adminStaff) {
            if (
                !ADMIN_FULL_NAME ||
                !ADMIN_DESIGNATION ||
                !ADMIN_DEPARTMENT ||
                !ADMIN_QUALIFICATION ||
                !ADMIN_EXPERIENCE
            ) {
                throw new Error(
                    "Admin Staff profile details are missing from .env"
                );
            }

            adminStaff = await Staff.create({
                user: admin._id,
                fullName: ADMIN_FULL_NAME,
                designation: ADMIN_DESIGNATION,
                department: ADMIN_DEPARTMENT,
                qualification: ADMIN_QUALIFICATION,
                experience: ADMIN_EXPERIENCE
            });

            console.log("Admin Staff profile created successfully!");
        } else {
            console.log("Admin Staff profile already exists!");
        }

    } catch (error) {
        console.log("Admin creation failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

createAdmin();
