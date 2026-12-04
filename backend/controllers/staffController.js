
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Staff = require("../models/Staff");

const createStaff = async (req, res) => {

    let session;

    try {

        session = await mongoose.startSession();

        const {
            facultyId,
            email,
            password,
            fullName,
            designation,
            department,
            qualification,
            experience
        } = req.body;

        // Validate required fields
        if (
            !facultyId || !email || !password ||
            !fullName || !designation ||
            !department || !qualification ||
            experience === undefined || experience === null
        ) {
            return res.status(400).json({
                message: "Please provide all required fields"
            });
        }

        // Validate experience
        if (
            !Number.isFinite(experience) ||
            experience < 0
        ) {
            return res.status(400).json({
                message: "Experience must be a non-negative number"
            });
        }

        // Check duplicate Faculty ID or email
        const existingUser = await User.findOne({
            $or: [
                { facultyId: facultyId.trim() },
                { email: email.trim().toLowerCase() }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Faculty ID or email already exists"
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Create both documents in one transaction
        await session.withTransaction(async () => {

            const [newUser] = await User.create([{
                facultyId: facultyId.trim(),
                email: email.trim().toLowerCase(),
                passwordHash,
                role: "staff",
                isActive: true
            }], { session });

            await Staff.create([{
                user: newUser._id,
                fullName,
                designation,
                department,
                qualification,
                experience
            }], { session });

        });

        return res.status(201).json({
            message: "Staff account created successfully"
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Faculty ID or email already exists"
            });
        }

        console.error("Staff creation error:", error.message);

        return res.status(500).json({
            message: "Unable to create staff account"
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


const getMyProfile = async (req, res) => {
    try {

        // Find the Staff profile linked to the logged-in user
        const staff = await Staff.findOne({
            user: req.user._id
        }).select("-__v");

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        return res.status(200).json({
            message: "Profile retrieved successfully",

            profile: {
                facultyId: req.user.facultyId,
                email: req.user.email,
                role: req.user.role,

                fullName: staff.fullName,
                designation: staff.designation,
                department: staff.department,
                qualification: staff.qualification,
                experience: staff.experience
            }
        });

    } catch (error) {

        console.error("Profile retrieval error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve profile"
        });

    }
};


const updateMyProfile = async (req, res) => {
    try {

        const {
            designation,
            qualification,
            experience
        } = req.body;

        // Only allow these three fields
        const allowedFields = [
            "designation",
            "qualification",
            "experience"
        ];

        // Reject attempts to update other fields
        const requestedFields = Object.keys(req.body);

        const invalidFields = requestedFields.filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                message: "You can only update designation, qualification and experience"
            });
        }

        // Validate text fields
        if (
            designation !== undefined &&
            (typeof designation !== "string" || !designation.trim())
        ) {
            return res.status(400).json({
                message: "Invalid designation"
            });
        }

        if (
            qualification !== undefined &&
            (typeof qualification !== "string" || !qualification.trim())
        ) {
            return res.status(400).json({
                message: "Invalid qualification"
            });
        }

        // Validate experience
        if (
            experience !== undefined &&
            (
                typeof experience !== "number" ||
                !Number.isFinite(experience) ||
                experience < 0
            )
        ) {
            return res.status(400).json({
                message: "Experience must be a non-negative number"
            });
        }

        if (requestedFields.length === 0) {
            return res.status(400).json({
                message: "Provide at least one field to update"
            });
        }

        const staff = await Staff.findOne({
            user: req.user._id
        });

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        // Update only permitted fields
        if (designation !== undefined) {
            staff.designation = designation.trim();
        }

        if (qualification !== undefined) {
            staff.qualification = qualification.trim();
        }

        if (experience !== undefined) {
            staff.experience = experience;
        }

        await staff.save();

        return res.status(200).json({
            message: "Profile updated successfully",
            profile: {
                designation: staff.designation,
                qualification: staff.qualification,
                experience: staff.experience
            }
        });

    } catch (error) {

        console.error("Profile update error:", error.message);

        return res.status(500).json({
            message: "Unable to update profile"
        });
    }
};

const getAllStaff = async (req, res) => {
    try {
        const staffList = await Staff.find()
            .select("-__v")
            .populate("user", "facultyId email role isActive");

        return res.status(200).json({
            message: "Staff list retrieved successfully",
            totalStaff: staffList.length,
            staff: staffList
        });

    } catch (error) {
        console.error("Get all staff error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve staff list"
        });
    }
};

const getStaffById = async (req, res) => {
    try {

        const { id } = req.params;

        // Validate MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid staff ID"
            });
        }

        // Find staff profile and populate account details
        const staff = await Staff.findById(id)
            .select("-__v")
            .populate("user", "facultyId email role isActive");

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        return res.status(200).json({
            message: "Staff profile retrieved successfully",
            staff
        });

    } catch (error) {

        console.error("Get staff by ID error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve staff profile"
        });
    }
};

const adminUpdateStaff = async (req, res) => {
    let session;

    try {

        const { id } = req.params;

        const {
            facultyId,
            email,
            fullName,
            designation,
            department,
            qualification,
            experience
        } = req.body;

        // Validate staff ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid staff ID"
            });
        }

        // Allowed fields
        const allowedFields = [
            "facultyId",
            "email",
            "fullName",
            "designation",
            "department",
            "qualification",
            "experience"
        ];

        const requestedFields = Object.keys(req.body);

        const invalidFields = requestedFields.filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                message: "Invalid fields provided"
            });
        }

        if (requestedFields.length === 0) {
            return res.status(400).json({
                message: "Provide at least one field to update"
            });
        }

                const textFields = [
            "facultyId",
            "email",
            "fullName",
            "designation",
            "department",
            "qualification"
        ];

        for (const field of textFields) {
            if (
                req.body[field] !== undefined &&
                (
                    typeof req.body[field] !== "string" ||
                    !req.body[field].trim()
                )
            ) {
                return res.status(400).json({
                    message: `Invalid ${field}`
                });
            }
        }

        if (
            experience !== undefined &&
            (
                typeof experience !== "number" ||
                !Number.isFinite(experience) ||
                experience < 0
            )
        ) {
            return res.status(400).json({
                message: "Experience must be a non-negative number"
            });
        }

        if (email !== undefined) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailRegex.test(email.trim())) {
                return res.status(400).json({
                    message: "Invalid email address"
                });
            }
        }

                session = await mongoose.startSession();

        await session.withTransaction(async () => {

            const staff = await Staff.findById(id).session(session);

            if (!staff) {
                const error = new Error("Staff profile not found");
                error.statusCode = 404;
                throw error;
            }

            const user = await User.findById(staff.user).session(session);

            if (!user) {
                const error = new Error("Linked user account not found");
                error.statusCode = 404;
                throw error;
            }

            // Check duplicate Faculty ID
            if (facultyId !== undefined) {
                const duplicateId = await User.findOne({
                    facultyId: facultyId.trim(),
                    _id: { $ne: user._id }
                }).session(session);

                if (duplicateId) {
                    const error = new Error("Faculty ID already exists");
                    error.statusCode = 409;
                    throw error;
                }

                user.facultyId = facultyId.trim();
            }

            // Check duplicate email
            if (email !== undefined) {
                const normalizedEmail = email.trim().toLowerCase();

                const duplicateEmail = await User.findOne({
                    email: normalizedEmail,
                    _id: { $ne: user._id }
                }).session(session);

                if (duplicateEmail) {
                    const error = new Error("Email already exists");
                    error.statusCode = 409;
                    throw error;
                }

                user.email = normalizedEmail;
            }

                        if (fullName !== undefined) {
                staff.fullName = fullName.trim();
            }

            if (designation !== undefined) {
                staff.designation = designation.trim();
            }

            if (department !== undefined) {
                staff.department = department.trim();
            }

            if (qualification !== undefined) {
                staff.qualification = qualification.trim();
            }

            if (experience !== undefined) {
                staff.experience = experience;
            }

            await user.save({ session });
            await staff.save({ session });

        });

                return res.status(200).json({
            message: "Staff profile updated successfully"
        });

    } catch (error) {

        console.error("Admin staff update error:", error.message);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : "Unable to update staff profile"
        });

    } finally {

        if (session) {
            await session.endSession();
        }
    }
};

const updateStaffStatus = async (req, res) => {
    try {

        const { id } = req.params;
        const { isActive } = req.body;

        // Validate staff ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid staff ID"
            });
        }

        // Validate account status
        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                message: "isActive must be true or false"
            });
        }

        // Find staff profile
        const staff = await Staff.findById(id);

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        // Find linked user account
        const user = await User.findById(staff.user);

        if (!user) {
            return res.status(404).json({
                message: "User account not found"
            });
        }

        // Prevent changing admin account status
        if (user.role !== "staff") {
            return res.status(403).json({
                message: "Cannot modify admin account status"
            });
        }

        // Update account status
        user.isActive = isActive;

        await user.save();

        return res.status(200).json({
            message: isActive
                ? "Staff account activated successfully"
                : "Staff account deactivated successfully",
            isActive: user.isActive
        });

    } catch (error) {

        console.error("Staff status update error:", error.message);

        return res.status(500).json({
            message: "Unable to update staff account status"
        });
    }
};

module.exports = {
    createStaff,
    getMyProfile,
    updateMyProfile,
    getAllStaff,
    getStaffById,
    adminUpdateStaff,
    updateStaffStatus
};