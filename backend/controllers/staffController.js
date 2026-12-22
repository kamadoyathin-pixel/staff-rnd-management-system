
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Staff = require("../models/Staff");

const ResearchRecord = require("../models/ResearchRecord");

const { Readable } = require("stream");

const {
    getResearchProofBucket,
    getProfilePhotoBucket
} = require("../config/database");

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
                experience: staff.experience,
                hasProfilePhoto: Boolean(staff.profilePhoto)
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
                experience: staff.experience,
                hasProfilePhoto: Boolean(staff.profilePhoto)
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


const createResearchRecord = async (req, res) => {
    console.log("CREATE RESEARCH CONTROLLER CALLED");
    try {
        const {
            category,
            titleOfPaper,
            title,
            calendarYear,
            academicYear,
            details,
            status
        } = req.body;
        const resolvedTitle = (titleOfPaper || title || "").trim();
        const resolvedCalendarYear = (calendarYear || academicYear || "").trim();
        // Validate required fields
        if (!category || !resolvedTitle || !resolvedCalendarYear || !details || !status) {
            return res.status(400).json({
                message: "Please provide all required research details"
            });
        }

        // Only allow these two initial statuses
        const allowedStatuses = ["Submitted", "Accepted"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid initial research status"
            });
        }

        // Find the logged-in staff member's profile
        const staff = await Staff.findOne({
            user: req.user._id
        }).lean();

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        // Create the research record
        const researchRecord = new ResearchRecord({
            staff: staff._id,
            category,
            titleOfPaper: resolvedTitle,
            calendarYear: resolvedCalendarYear,
            status,
            details,

            // Record initial status history
            statusHistory: [{
                status,
                changedBy: req.user._id
            }]
        });

        await researchRecord.save();

        return res.status(201).json({
            message: "Research record created successfully",
            researchRecord
        });
       

    } catch (error) {
        console.error("Research submission error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to create research record"
        });
    }
};


const getMyResearchRecords = async (req, res) => {
    try {
        // Find the logged-in staff member
        const staff = await Staff.findOne({
            user: req.user._id
        });

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        // Retrieve only this staff member's research records
        const records = await ResearchRecord.find({
            staff: staff._id
        })
        .sort({ updatedAt: -1 })
        .select("-__v")
        .lean();

        return res.status(200).json({
            message: "Research records retrieved successfully",
            totalRecords: records.length,
            records
        });

    } catch (error) {
        console.error("Research retrieval error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve research records"
        });
    }
};



const updateMyResearchStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        // Both staff and admin can update their OWN research
        if (!["staff", "admin"].includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid research record ID"
            });
        }

        // Only allow the status field
        const requestedFields = Object.keys(req.body);

        if (
            requestedFields.length !== 1 ||
            requestedFields[0] !== "status"
        ) {
            return res.status(400).json({
                message: "Only the status field can be updated"
            });
        }

        // Find the logged-in user's Staff profile
        const staff = await Staff.findOne({
            user: req.user._id
        });

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        // Ownership check: Admin and staff can update only their own record
        const researchRecord = await ResearchRecord.findOne({
            _id: id,
            staff: staff._id
        });

        if (!researchRecord) {
            return res.status(404).json({
                message: "Research record not found"
            });
        }

        const allowedNextStatus = {
            Submitted: "Accepted",
            Accepted: "Published",
            Published: null
        };

        if (allowedNextStatus[researchRecord.status] !== status) {
            return res.status(400).json({
                message: `Invalid status transition from ${researchRecord.status} to ${status}`
            });
        }

        // Proof is mandatory before publishing
        if (status === "Published" && !researchRecord.proof) {
            return res.status(400).json({
                message: "Proof image is required before publishing"
            });
        }

        researchRecord.status = status;

        researchRecord.statusHistory.push({
            status,
            changedBy: req.user._id
        });

        await researchRecord.save();

        return res.status(200).json({
            message: "Research status updated successfully",
            researchRecord
        });

    } catch (error) {
        console.error("Research status update error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to update research status"
        });
    }
};



const updateMyResearchDetails = async (req, res) => {
    try {
        const { id } = req.params;

        // Only the details field can be updated
        if (
            Object.keys(req.body).length !== 1 ||
            !req.body.details ||
            typeof req.body.details !== "object" ||
            Array.isArray(req.body.details)
        ) {
            return res.status(400).json({
                message: "Please provide valid research details"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid research record ID"
            });
        }

        // Map each category to its details object and allowed fields
        const categoryFields = {
            "Journal": {
                key: "journal",
                fields: [
                    "journalName", "volume", "number", "doi",
                    "publicationMonth", "publicationYear", "pageNumber", "issn",
                    "indexing", "sdgGoals"
                ]
            },
            "Conference": {
                key: "conference",
                fields: [
                    "conferenceName", "volume", "number", "doi",
                    "isbn", "publicationMonth", "publicationYear", "pageNumber",
                    "indexing"
                ]
            },
            "Book Publication": {
                key: "book",
                fields: [
                    "isbnIssn", "publisher", "publicationMonth", "publicationYear"
                ]
            },
            "Book Chapter": {
                key: "bookChapter",
                fields: [
                    "bookTitle", "isbnIssn", "publisher",
                    "publicationMonth", "publicationYear"
                ]
            },
            "Patent": {
                key: "patent",
                fields: [
                    "inventors", "applicationNumber", "filingDate",
                    "publicationDate", "patentStatus"
                ]
            }
        };

        // Find the logged-in user's Staff profile
        const staff = await Staff.findOne({
            user: req.user._id
        });

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        // Ownership check
        const researchRecord = await ResearchRecord.findOne({
            _id: id,
            staff: staff._id
        });

        if (!researchRecord) {
            return res.status(404).json({
                message: "Research record not found"
            });
        }

        // Remaining details can only be entered after acceptance
        if (researchRecord.status !== "Accepted") {
            return res.status(400).json({
                message: "Research details can only be completed after acceptance"
            });
        }

        const categoryConfig = categoryFields[researchRecord.category];

        if (!categoryConfig) {
            return res.status(400).json({
                message: "Invalid research category"
            });
        }

        const suppliedKeys = Object.keys(req.body.details);

        // Only the correct category's details are accepted
        if (
            suppliedKeys.length !== 1 ||
            suppliedKeys[0] !== categoryConfig.key
        ) {
            return res.status(400).json({
                message: "Details do not match the research category"
            });
        }

        const incomingDetails =
            req.body.details[categoryConfig.key];

        if (
            !incomingDetails ||
            typeof incomingDetails !== "object" ||
            Array.isArray(incomingDetails)
        ) {
            return res.status(400).json({
                message: "Invalid category details"
            });
        }

        // Reject unexpected fields
        const invalidFields = Object.keys(incomingDetails).filter(
            field => !categoryConfig.fields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                message: "Invalid research detail fields",
                invalidFields
            });
        }

        // Merge with initial details instead of replacing them
        const existingDetails =
            researchRecord.details[categoryConfig.key]?.toObject?.() || {};

        const mergedDetails = {
            ...existingDetails,
            ...incomingDetails
        };

        if (categoryConfig.key !== "patent") {
            const m = Number(mergedDetails.publicationMonth);
            const y = Number(mergedDetails.publicationYear);
            mergedDetails.publicationMonth = Number.isInteger(m) && m >= 1 && m <= 12 ? m : 12;
            mergedDetails.publicationYear = Number.isInteger(y) && y >= 1900 && y <= 2100 ? y : 2000;
        }

        researchRecord.set(
            `details.${categoryConfig.key}`,
            mergedDetails
        );

        await researchRecord.save();

        return res.status(200).json({
            message: "Research details updated successfully",
            researchRecord
        });

    } catch (error) {
        console.error(
            "Research details update error:",
            error.message
        );

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to update research details"
        });
    }
};



const uploadResearchProof = async (req, res) => {
    let uploadedFileId = null;

    try {
        const { id } = req.params;

        // Staff and admin can upload proof for their OWN records
        if (!["staff", "admin"].includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid research record ID"
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Proof file is required"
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

        // Strict ownership check
        const researchRecord = await ResearchRecord.findOne({
            _id: id,
            staff: staff._id
        });

        if (!researchRecord) {
            return res.status(404).json({
                message: "Research record not found"
            });
        }

        if (researchRecord.status !== "Accepted") {
            return res.status(400).json({
                message: "Proof can only be uploaded for accepted research records"
            });
        }

        if (researchRecord.proof) {
            return res.status(400).json({
                message: "Proof has already been uploaded"
            });
        }

        const bucket = getResearchProofBucket();

        const uploadStream = bucket.openUploadStream(
            `proof-${researchRecord._id}-${Date.now()}`,
            {
                contentType: req.file.mimetype,
                metadata: {
                    researchRecordId: researchRecord._id.toString(),
                    staffId: staff._id.toString()
                }
            }
        );

        uploadedFileId = uploadStream.id;

        await new Promise((resolve, reject) => {
            uploadStream.once("finish", resolve);
            uploadStream.once("error", reject);

            Readable.from([req.file.buffer]).pipe(uploadStream);
        });

        researchRecord.proof = {
            storageKey: uploadedFileId.toString(),
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size
        };

        await researchRecord.save();

        return res.status(200).json({
            message: "Research proof uploaded successfully",
            proof: researchRecord.proof
        });

    } catch (error) {

        // Clean up GridFS file if saving the record fails
        if (uploadedFileId) {
            try {
                const bucket = getResearchProofBucket();
                await bucket.delete(uploadedFileId);
            } catch (cleanupError) {
                console.error(
                    "GridFS cleanup error:",
                    cleanupError.message
                );
            }
        }

        console.error("Research proof upload error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to upload research proof"
        });
    }
};


const getResearchProof = async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Only staff and admin can retrieve research proof
        if (
            req.user.role !== "staff" &&
            req.user.role !== "admin"
        ) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        // 2. Validate research record ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid research record ID"
            });
        }

        // 3. Find the research record
        const researchRecord = await ResearchRecord.findById(id)
            .select("staff proof");

        if (!researchRecord) {
            return res.status(404).json({
                message: "Research record not found"
            });
        }

        // 4. Staff can access only their own research proof
        if (req.user.role === "staff") {
            const staff = await Staff.findOne({
                user: req.user._id
            });

            if (!staff) {
                return res.status(404).json({
                    message: "Staff profile not found"
                });
            }

            if (!researchRecord.staff.equals(staff._id)) {
                return res.status(404).json({
                    message: "Research record not found"
                });
            }
        }

        // 5. Check whether proof exists
        if (!researchRecord.proof) {
            return res.status(404).json({
                message: "Research proof not found"
            });
        }

        // 6. Validate the stored GridFS file ID
        const storageKey = researchRecord.proof.storageKey;

        if (!mongoose.Types.ObjectId.isValid(storageKey)) {
            return res.status(500).json({
                message: "Invalid proof storage reference"
            });
        }

        const fileId = new mongoose.Types.ObjectId(storageKey);

        // 7. Get the GridFS bucket
        const bucket = getResearchProofBucket();

        // 8. Check whether the file exists in GridFS
        const files = await bucket.find({
            _id: fileId
        }).limit(1).toArray();

        if (files.length === 0) {
            return res.status(404).json({
                message: "Proof file not found in storage"
            });
        }

        const file = files[0];

        // 9. Set secure response headers
        res.set({
            "Content-Type": researchRecord.proof.mimeType,
            "Content-Length": file.length,
            "Content-Disposition":
                `inline; filename*=UTF-8''${encodeURIComponent(
                    researchRecord.proof.originalName
                )}`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store"
        });

        // 10. Stream the file from GridFS to the client
        const downloadStream = bucket.openDownloadStream(fileId);

        downloadStream.on("error", (error) => {
            console.error("GridFS download error:", error.message);

            if (!res.headersSent) {
                res.status(404).json({
                    message: "Unable to retrieve proof file"
                });
            } else {
                res.destroy(error);
            }
        });

        downloadStream.pipe(res);

    } catch (error) {
        console.error(
            "Research proof retrieval error:",
            error.message
        );

        if (!res.headersSent) {
            return res.status(500).json({
                message: "Unable to retrieve research proof"
            });
        }
    }
};

const getAllResearchRecords = async (req, res) => {
    try {

        const { category, department, calendarYear, status, startDate, endDate } = req.query;

        const normalizedDepartment = department?.trim();
        // Validate calendar year
        if (
            calendarYear &&
            !/^\d{2}\sJAN\s\d{4}\s-\s\d{2}\sDEC\s\d{4}$/.test(calendarYear)
        ) {
            return res.status(400).json({
                message: "Invalid calendar year format. Use e.g. 01 JAN 2026 - 31 DEC 2026"
            });
        }
        // Allowed research statuses
        const allowedStatuses = [
            "Submitted",
            "Accepted",
            "Published"
        ];

        // Validate status
        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Invalid research status"
            });
        }
        const allowedCategories = [
            "Journal",
            "Conference",
            "Book Publication",
            "Book Chapter",
            "Patent"
        ];

        // Validate category
        if (category && !allowedCategories.includes(category)) {
            return res.status(400).json({
                message: "Invalid research category"
            });
        }

        // Retrieve research records with optional category filter
        const pipeline = [];

        // Filter by category if provided
        if (category) {
            pipeline.push({
                $match: { category }
            });
        }

        // Filter by calendar year if provided
        if (calendarYear) {
            pipeline.push({
                $match: { calendarYear }
            });
        }

        // Filter by effective date (updatedAt, which equals createdAt if never updated)
        if (startDate || endDate) {
            const dateMatch = {};
            if (startDate) {
                const s = new Date(startDate);
                if (!Number.isNaN(s.getTime())) dateMatch.$gte = s;
            }
            if (endDate) {
                const e = new Date(endDate);
                if (!Number.isNaN(e.getTime())) {
                    e.setHours(23, 59, 59, 999);
                    dateMatch.$lte = e;
                }
            }
            if (Object.keys(dateMatch).length > 0) {
                pipeline.push({ $match: { updatedAt: dateMatch } });
            }
        }

        // Filter by status if provided
        if (status) {
            pipeline.push({
                $match: { status }
            });
        }

        // Connect ResearchRecord with Staff
        pipeline.push(
            {
                $lookup: {
                    from: Staff.collection.name,
                    localField: "staff",
                    foreignField: "_id",
                    as: "staff"
                }
            },
            {
                $unwind: {
                    path: "$staff",
                    preserveNullAndEmptyArrays: true
                }
            }
        );

        // Filter by department if provided
        if (normalizedDepartment) {
            pipeline.push({
                $match: {
                    "staff.department": normalizedDepartment
                }
            });
        }

        // Retrieve linked User account information
        pipeline.push(
            {
                $lookup: {
                    from: User.collection.name,
                    let: { userId: "$staff.user" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $eq: ["$_id", "$$userId"]
                                }
                            }
                        },
                        {
                            $project: {
                                facultyId: 1,
                                email: 1
                            }
                        }
                    ],
                    as: "linkedUser"
                }
            },
            {
                $addFields: {
                    "staff.user": {
                        $arrayElemAt: ["$linkedUser", 0]
                    }
                }
            },
            {
                $project: {
                    __v: 0,
                    linkedUser: 0
                }
            },
            {
                $sort: {
                    updatedAt: -1
                }
            }
        );

const records = await ResearchRecord.aggregate(pipeline);

        return res.status(200).json({
            message: "All research records retrieved successfully",
            totalRecords: records.length,
            records
        });

    } catch (error) {

        console.error(
            "Admin research retrieval error:",
            error.message
        );

        return res.status(500).json({
            message: "Unable to retrieve research records"
        });
    }
};

const getAdminResearchAnalytics = async (req, res) => {
    try {
        const categoriesList = [
            "Journal",
            "Conference",
            "Book Publication",
            "Book Chapter",
            "Patent"
        ];

        const adminStaff = await Staff.findOne({
            user: req.user._id
        })
            .select("department")
            .lean();

        if (!adminStaff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        const department = String(adminStaff.department || "").trim();

        const overall = {
            totalStaff: 0,
            totalRecords: 0,
            submitted: 0,
            accepted: 0,
            published: 0
        };

        const categories = {};
        for (const cat of categoriesList) {
            categories[cat] = {
                total: 0,
                submitted: 0,
                accepted: 0,
                published: 0
            };
        }

        if (!department) {
            return res.status(200).json({
                message: "Department research analytics retrieved successfully",
                department: "",
                overall,
                categories,
                summary: {
                    journal: { ...categories.Journal, scopus: 0, wos: 0, sci: 0, refereed: 0 },
                    conference: { ...categories.Conference, scopus: 0, wos: 0 },
                    book: { ...categories["Book Publication"] },
                    bookChapter: { ...categories["Book Chapter"] },
                    patent: {
                        total: 0,
                        filed: 0,
                        published: 0,
                        granted: 0,
                        accepted: 0,
                        submitted: 0,
                        grantedTrackedInSchema: false
                    }
                },
                generatedAt: new Date().toISOString()
            });
        }

        const [researchAgg, staffAgg] = await Promise.all([
            ResearchRecord.aggregate([
                {
                    $lookup: {
                        from: Staff.collection.name,
                        localField: "staff",
                        foreignField: "_id",
                        as: "staffDoc"
                    }
                },
                {
                    $addFields: {
                        staffDoc: { $arrayElemAt: ["$staffDoc", 0] }
                    }
                },
                {
                    $addFields: {
                        resolvedDepartment: {
                            $trim: {
                                input: { $ifNull: ["$staffDoc.department", ""] }
                            }
                        }
                    }
                },
                {
                    $match: {
                        resolvedDepartment: department
                    }
                },
                {
                    $facet: {
                        overall: [
                            {
                                $group: {
                                    _id: "$status",
                                    count: { $sum: 1 }
                                }
                            }
                        ],
                        byCategory: [
                            {
                                $group: {
                                    _id: {
                                        category: "$category",
                                        status: "$status"
                                    },
                                    count: { $sum: 1 }
                                }
                            }
                        ],
                        journalIndexing: [
                            { $match: { category: "Journal" } },
                            {
                                $group: {
                                    _id: null,
                                    scopus: {
                                        $sum: {
                                            $cond: [
                                                { $in: ["Scopus", { $ifNull: ["$details.journal.indexing", []] }] },
                                                1,
                                                0
                                            ]
                                        }
                                    },
                                    wos: {
                                        $sum: {
                                            $cond: [
                                                { $in: ["WoS", { $ifNull: ["$details.journal.indexing", []] }] },
                                                1,
                                                0
                                            ]
                                        }
                                    },
                                    sci: {
                                        $sum: {
                                            $cond: [
                                                { $in: ["SCI", { $ifNull: ["$details.journal.indexing", []] }] },
                                                1,
                                                0
                                            ]
                                        }
                                    },
                                    refereed: {
                                        $sum: {
                                            $cond: [
                                                { $in: ["Refereed", { $ifNull: ["$details.journal.indexing", []] }] },
                                                1,
                                                0
                                            ]
                                        }
                                    }
                                }
                            }
                        ],
                        conferenceIndexing: [
                            { $match: { category: "Conference" } },
                            {
                                $group: {
                                    _id: null,
                                    scopus: {
                                        $sum: {
                                            $cond: [
                                                { $in: ["Scopus", { $ifNull: ["$details.conference.indexing", []] }] },
                                                1,
                                                0
                                            ]
                                        }
                                    },
                                    wos: {
                                        $sum: {
                                            $cond: [
                                                { $in: ["WoS", { $ifNull: ["$details.conference.indexing", []] }] },
                                                1,
                                                0
                                            ]
                                        }
                                    }
                                }
                            }
                        ],
                        patentStats: [
                            { $match: { category: "Patent" } },
                            {
                                $group: {
                                    _id: null,
                                    total: { $sum: 1 },
                                    submitted: {
                                        $sum: { $cond: [{ $eq: ["$status", "Submitted"] }, 1, 0] }
                                    },
                                    accepted: {
                                        $sum: { $cond: [{ $eq: ["$status", "Accepted"] }, 1, 0] }
                                    },
                                    published: {
                                        $sum: {
                                            $cond: [
                                                {
                                                    $or: [
                                                        { $eq: ["$status", "Published"] },
                                                        {
                                                            $regexMatch: {
                                                                input: { $ifNull: ["$details.patent.patentStatus", ""] },
                                                                regex: "published",
                                                                options: "i"
                                                            }
                                                        }
                                                    ]
                                                },
                                                1,
                                                0
                                            ]
                                        }
                                    },
                                    filed: {
                                        $sum: {
                                            $cond: [
                                                {
                                                    $or: [
                                                        { $ne: [{ $ifNull: ["$details.patent.filingDate", null] }, null] },
                                                        {
                                                            $regexMatch: {
                                                                input: { $ifNull: ["$details.patent.patentStatus", ""] },
                                                                regex: "filed",
                                                                options: "i"
                                                            }
                                                        }
                                                    ]
                                                },
                                                1,
                                                0
                                            ]
                                        }
                                    },
                                    granted: {
                                        $sum: {
                                            $cond: [
                                                {
                                                    $regexMatch: {
                                                        input: { $ifNull: ["$details.patent.patentStatus", ""] },
                                                        regex: "granted",
                                                        options: "i"
                                                    }
                                                },
                                                1,
                                                0
                                            ]
                                        }
                                    }
                                }
                            }
                        ]
                    }
                }
            ]),
            Staff.aggregate([
                {
                    $lookup: {
                        from: User.collection.name,
                        localField: "user",
                        foreignField: "_id",
                        as: "userDoc"
                    }
                },
                {
                    $addFields: {
                        userDoc: { $arrayElemAt: ["$userDoc", 0] },
                        resolvedDepartment: {
                            $trim: {
                                input: { $ifNull: ["$department", ""] }
                            }
                        }
                    }
                },
                {
                    $match: {
                        "userDoc.role": "staff",
                        resolvedDepartment: department
                    }
                },
                {
                    $count: "count"
                }
            ])
        ]);

        const researchFacet = researchAgg[0] || {
            overall: [],
            byCategory: []
        };

        overall.totalStaff = staffAgg[0]?.count || 0;

        for (const row of researchFacet.overall) {
            const count = row.count || 0;
            overall.totalRecords += count;
            if (row._id === "Submitted") overall.submitted += count;
            else if (row._id === "Accepted") overall.accepted += count;
            else if (row._id === "Published") overall.published += count;
        }

        for (const row of researchFacet.byCategory) {
            const cat = row._id?.category;
            const status = row._id?.status;
            const count = row.count || 0;
            if (!categories[cat]) continue;
            categories[cat].total += count;
            if (status === "Submitted") categories[cat].submitted += count;
            else if (status === "Accepted") categories[cat].accepted += count;
            else if (status === "Published") categories[cat].published += count;
        }

        const journalIdx = researchFacet.journalIndexing?.[0] || {};
        const conferenceIdx = researchFacet.conferenceIndexing?.[0] || {};
        const patentFacet = researchFacet.patentStats?.[0] || {};

        const summary = {
            journal: {
                ...categories.Journal,
                scopus: journalIdx.scopus || 0,
                wos: journalIdx.wos || 0,
                sci: journalIdx.sci || 0,
                refereed: journalIdx.refereed || 0
            },
            conference: {
                ...categories.Conference,
                scopus: conferenceIdx.scopus || 0,
                wos: conferenceIdx.wos || 0
            },
            book: {
                ...categories["Book Publication"]
            },
            bookChapter: {
                ...categories["Book Chapter"]
            },
            patent: {
                total: patentFacet.total || 0,
                filed: patentFacet.filed || 0,
                published: patentFacet.published || 0,
                granted: patentFacet.granted || 0,
                accepted: patentFacet.accepted || 0,
                submitted: patentFacet.submitted || 0,
                grantedTrackedInSchema: false
            }
        };

        return res.status(200).json({
            message: "Department research analytics retrieved successfully",
            department,
            overall,
            categories,
            summary,
            generatedAt: new Date().toISOString()
        });
    } catch (error) {
        console.error("Admin research analytics error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve research analytics"
        });
    }
};

const getResearchRecordById = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate research record ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid research record ID"
            });
        }

        // Retrieve individual research record
        const record = await ResearchRecord.findById(id)
            .select("-__v")
            .populate({
                path: "staff",
                select: "fullName designation department user",
                populate: {
                    path: "user",
                    select: "facultyId email"
                }
            });

        // Check whether record exists
        if (!record) {
            return res.status(404).json({
                message: "Research record not found"
            });
        }

        return res.status(200).json({
            message: "Research record retrieved successfully",
            record
        });

    } catch (error) {

        console.error(
            "Individual research retrieval error:",
            error.message
        );

        return res.status(500).json({
            message: "Unable to retrieve research record"
        });
    }
};



// Validate common report filters
const getReportFilters = (query) => {

    const { calendarYear, category, status } = query;

    const allowedStatuses = [
        "Submitted",
        "Accepted",
        "Published"
    ];

    const allowedCategories = [
        "Journal",
        "Conference",
        "Book Publication",
        "Book Chapter",
        "Patent"
    ];

    if (
        calendarYear &&
        !/^\d{2}\sJAN\s\d{4}\s-\s\d{2}\sDEC\s\d{4}$/.test(calendarYear)
    ) {
        return {
            error: "Invalid calendar year format. Use e.g. 01 JAN 2026 - 31 DEC 2026"
        };
    }

    if (category && !allowedCategories.includes(category)) {
        return { error: "Invalid research category" };
    }

    if (status && !allowedStatuses.includes(status)) {
        return { error: "Invalid research status" };
    }

    return {
        filter: {
            status: status || "Published",
            ...(calendarYear && { calendarYear }),
            ...(category && { category })
        }
    };
};


// Retrieve records with staff details for reports
const getReportRecords = async (filter) => {

    const records = await ResearchRecord.find(filter)
        .select("-__v -statusHistory")
        .populate({
            path: "staff",
            select: "fullName designation department user",
            populate: {
                path: "user",
                select: "facultyId"
            }
        })
        .sort({ calendarYear: -1, updatedAt: -1 })
        .lean();

    // Return proof endpoint, not the internal GridFS storage ID
    return records.map(record => {

        const proofAvailable = Boolean(record.proof);

        if (record.proof) {
            delete record.proof.storageKey;
        }

        return {
            ...record,
            proofAvailable,
            proofUrl: proofAvailable
                ? `/api/staff/research/${record._id}/proof`
                : null
        };
    });
};


// 1. Individual staff research report
const getIndividualResearchReport = async (req, res) => {

    try {

        const { staffId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(staffId)) {
            return res.status(400).json({
                message: "Invalid staff ID"
            });
        }

        const staff = await Staff.findById(staffId)
            .select("-__v")
            .populate("user", "facultyId");

        if (!staff) {
            return res.status(404).json({
                message: "Staff profile not found"
            });
        }

        const result = getReportFilters(req.query);

        if (result.error) {
            return res.status(400).json({
                message: result.error
            });
        }

        const records = await getReportRecords({
            staff: staff._id,
            ...result.filter
        });

        return res.status(200).json({
            message: "Individual research report generated successfully",
            reportType: "Individual",
            generatedAt: new Date(),
            staff,
            totalRecords: records.length,
            records
        });

    } catch (error) {

        console.error("Individual report error:", error.message);

        return res.status(500).json({
            message: "Unable to generate individual research report"
        });
    }
};


// 2. Department-wise research report
const getDepartmentResearchReport = async (req, res) => {

    try {

        const department = req.query.department?.trim();

        if (!department) {
            return res.status(400).json({
                message: "Department is required"
            });
        }

        const result = getReportFilters(req.query);

        if (result.error) {
            return res.status(400).json({
                message: result.error
            });
        }

        const staffList = await Staff.find({ department })
            .select("fullName designation department user")
            .populate("user", "facultyId")
            .lean();

        const staffIds = staffList.map(staff => staff._id);

        const records = await getReportRecords({
            staff: { $in: staffIds },
            ...result.filter
        });

        // Group records under their respective staff members
        const staffReports = staffList.map(staff => {

            const staffRecords = records.filter(
                record =>
                    record.staff &&
                    record.staff._id.toString() === staff._id.toString()
            );

            return {
                staff,
                totalRecords: staffRecords.length,
                records: staffRecords
            };
        });

        return res.status(200).json({
            message: "Department research report generated successfully",
            reportType: "Department-wise",
            generatedAt: new Date(),
            department,
            totalStaff: staffList.length,
            totalRecords: records.length,
            staffReports
        });

    } catch (error) {

        console.error("Department report error:", error.message);

        return res.status(500).json({
            message: "Unable to generate department research report"
        });
    }
};


// 3. Annual research report
const getAnnualResearchReport = async (req, res) => {

    try {

        const result = getReportFilters(req.query);

        if (result.error) {
            return res.status(400).json({
                message: result.error
            });
        }

        const records = await getReportRecords(result.filter);

        // Group records by calendar year
        const calendarYears = {};

        for (const record of records) {

            const year = record.calendarYear;

            if (!calendarYears[year]) {
                calendarYears[year] = {
                    calendarYear: year,
                    totalRecords: 0,
                    categoryCounts: {
                        Journal: 0,
                        Conference: 0,
                        "Book Publication": 0,
                        "Book Chapter": 0,
                        Patent: 0
                    },
                    records: []
                };
            }

            calendarYears[year].totalRecords++;
            calendarYears[year].categoryCounts[record.category]++;
            calendarYears[year].records.push(record);
        }

        const annualReports = Object.values(calendarYears)
            .sort((a, b) =>
                b.calendarYear.localeCompare(a.calendarYear)
            );

        return res.status(200).json({
            message: "Annual research report generated successfully",
            reportType: "Annual",
            generatedAt: new Date(),
            totalRecords: records.length,
            totalAcademicYears: annualReports.length,
            annualReports
        });

    } catch (error) {

        console.error("Annual report error:", error.message);

        return res.status(500).json({
            message: "Unable to generate annual research report"
        });
    }
};




const deleteMyResearchRecord = async (req, res) => {
    try {
        const { id } = req.params;

        // Both staff and admin can delete their OWN records
        if (!["staff", "admin"].includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid research record ID"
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

        // Strict ownership check
        const record = await ResearchRecord.findOne({
            _id: id,
            staff: staff._id
        });

        if (!record) {
            return res.status(404).json({
                message: "Research record not found"
            });
        }

        const storageKey = record.proof?.storageKey;

        await ResearchRecord.deleteOne({
            _id: record._id
        });

        let proofCleanupWarning = null;

        // Remove associated GridFS proof
        if (storageKey) {
            try {
                if (!mongoose.Types.ObjectId.isValid(storageKey)) {
                    throw new Error("Invalid proof storage reference");
                }

                const bucket = getResearchProofBucket();

                await bucket.delete(
                    new mongoose.Types.ObjectId(storageKey)
                );

            } catch (cleanupError) {
                console.error(
                    "Research proof cleanup error:",
                    cleanupError.message
                );

                proofCleanupWarning =
                    "Research record deleted, but its proof file could not be removed from storage";
            }
        }

        return res.status(200).json({
            message: "Research record deleted successfully",
            proofCleanupWarning
        });

    } catch (error) {
        console.error(
            "Research deletion error:",
            error.message
        );

        return res.status(500).json({
            message: "Unable to delete research record"
        });
    }
};



const uploadMyProfilePhoto = async (req, res) => {
    let uploadedFileId = null;

    try {
        if (!req.file) {
            return res.status(400).json({
                message: "Profile photo file is required"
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

        const bucket = getProfilePhotoBucket();
        const previousKey = staff.profilePhoto?.storageKey;

        const uploadStream = bucket.openUploadStream(
            `avatar-${staff._id}-${Date.now()}`,
            {
                contentType: req.file.mimetype,
                metadata: {
                    staffId: staff._id.toString()
                }
            }
        );

        uploadedFileId = uploadStream.id;

        await new Promise((resolve, reject) => {
            uploadStream.once("finish", resolve);
            uploadStream.once("error", reject);

            Readable.from([req.file.buffer]).pipe(uploadStream);
        });

        staff.profilePhoto = {
            storageKey: uploadedFileId.toString(),
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size
        };

        await staff.save();

        // Remove old profile photo from GridFS if replacing
        if (previousKey && mongoose.Types.ObjectId.isValid(previousKey)) {
            try {
                await bucket.delete(new mongoose.Types.ObjectId(previousKey));
            } catch (cleanupError) {
                console.error("Old profile photo cleanup error:", cleanupError.message);
            }
        }

        return res.status(200).json({
            message: "Profile photo uploaded successfully",
            hasProfilePhoto: true
        });
    } catch (error) {
        if (uploadedFileId) {
            try {
                const bucket = getProfilePhotoBucket();
                await bucket.delete(uploadedFileId);
            } catch (cleanupError) {
                console.error("Profile photo cleanup error:", cleanupError.message);
            }
        }

        console.error("Profile photo upload error:", error.message);

        return res.status(500).json({
            message: "Unable to upload profile photo"
        });
    }
};

const getMyProfilePhoto = async (req, res) => {
    try {
        const staff = await Staff.findOne({
            user: req.user._id
        }).select("profilePhoto");

        if (!staff || !staff.profilePhoto) {
            return res.status(404).json({
                message: "Profile photo not found"
            });
        }

        const storageKey = staff.profilePhoto.storageKey;
        if (!mongoose.Types.ObjectId.isValid(storageKey)) {
            return res.status(500).json({
                message: "Invalid profile photo storage reference"
            });
        }

        const fileId = new mongoose.Types.ObjectId(storageKey);
        const bucket = getProfilePhotoBucket();
        const files = await bucket.find({ _id: fileId }).limit(1).toArray();

        if (files.length === 0) {
            return res.status(404).json({
                message: "Profile photo not found in storage"
            });
        }

        res.set({
            "Content-Type": staff.profilePhoto.mimeType,
            "Content-Length": files[0].length,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store"
        });

        const downloadStream = bucket.openDownloadStream(fileId);
        downloadStream.on("error", (error) => {
            console.error("Profile photo stream error:", error.message);
            if (!res.headersSent) {
                res.status(404).json({ message: "Unable to retrieve profile photo" });
            } else {
                res.destroy(error);
            }
        });
        downloadStream.pipe(res);
    } catch (error) {
        console.error("Profile photo retrieval error:", error.message);
        if (!res.headersSent) {
            return res.status(500).json({
                message: "Unable to retrieve profile photo"
            });
        }
    }
};

// Minimal zero-dependency ZIP builder (STORE method)
const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        t[i] = c >>> 0;
    }
    return t;
})();

function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const { name, data } of entries) {
        const nameBuf = Buffer.from(name, "utf8");
        const crc = crc32(data);
        const size = data.length;

        const local = Buffer.alloc(30 + nameBuf.length);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0, 6);
        local.writeUInt16LE(0, 8); // STORE
        local.writeUInt16LE(0, 10);
        local.writeUInt16LE(0, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(size, 18);
        local.writeUInt32LE(size, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        local.writeUInt16LE(0, 28);
        nameBuf.copy(local, 30);

        localParts.push(local, data);

        const central = Buffer.alloc(46 + nameBuf.length);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0, 8);
        central.writeUInt16LE(0, 10);
        central.writeUInt16LE(0, 12);
        central.writeUInt16LE(0, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(size, 20);
        central.writeUInt32LE(size, 24);
        central.writeUInt16LE(nameBuf.length, 28);
        central.writeUInt16LE(0, 30);
        central.writeUInt16LE(0, 32);
        central.writeUInt16LE(0, 34);
        central.writeUInt16LE(0, 36);
        central.writeUInt32LE(0, 38);
        central.writeUInt32LE(offset, 42);
        nameBuf.copy(central, 46);

        centralParts.push(central);
        offset += local.length + size;
    }

    const centralDir = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralDir.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    return Buffer.concat([...localParts, centralDir, eocd]);
}

const downloadFilteredProofs = async (req, res) => {
    try {
        const { category, department, calendarYear, status, startDate, endDate, fnr, fromMonth, fromYear, toMonth, toYear } = req.query;
        const query = { proof: { $exists: true } };

        if (category && category !== "ALL") query.category = category;
        if (calendarYear && calendarYear !== "ALL") query.calendarYear = calendarYear;
        if (status && status !== "ALL") query.status = status;

        const isFnr = fnr === "true";
        if (isFnr && (startDate || endDate)) {
            const dateMatch = {};
            if (startDate) {
                const s = new Date(startDate);
                if (!Number.isNaN(s.getTime())) dateMatch.$gte = s;
            }
            if (endDate) {
                const e = new Date(endDate);
                if (!Number.isNaN(e.getTime())) {
                    e.setHours(23, 59, 59, 999);
                    dateMatch.$lte = e;
                }
            }
            if (Object.keys(dateMatch).length > 0) query.createdAt = dateMatch;
        }

        const records = await ResearchRecord.find(query)
            .populate({
                path: "staff",
                select: "fullName department user",
                populate: { path: "user", select: "facultyId" }
            })
            .lean();

        const getPubMonthYear = (rec) => {
            if (rec.category === "Patent") {
                const dt = rec.details?.patent?.publicationDate || rec.details?.patent?.filingDate;
                if (dt) {
                    const d = new Date(dt);
                    if (!Number.isNaN(d.getTime())) {
                        return { month: d.getMonth() + 1, year: d.getFullYear() };
                    }
                }
                return { month: 12, year: 2000 };
            }
            const keyMap = {
                "Journal": "journal",
                "Conference": "conference",
                "Book Publication": "book",
                "Book Chapter": "bookChapter"
            };
            const d = rec.details?.[keyMap[rec.category]] || {};
            const m = Number(d.publicationMonth);
            const y = Number(d.publicationYear);
            return {
                month: Number.isInteger(m) && m >= 1 && m <= 12 ? m : 12,
                year: Number.isInteger(y) && y >= 1900 ? y : 2000
            };
        };

        const fromVal = fromYear ? Number(fromYear) * 12 + (Number(fromMonth) || 1) : null;
        const toVal = toYear ? Number(toYear) * 12 + (Number(toMonth) || 12) : null;

        const filtered = records.filter(r => {
            if (department && department !== "ALL" && r.staff?.department !== department.trim()) return false;
            if (!isFnr && (fromVal !== null || toVal !== null)) {
                const { month, year } = getPubMonthYear(r);
                const val = year * 12 + month;
                if (fromVal !== null && val < fromVal) return false;
                if (toVal !== null && val > toVal) return false;
            }
            return true;
        });

        if (filtered.length === 0) {
            return res.status(404).json({ message: "No proof files found for the selected filters" });
        }

        const bucket = getResearchProofBucket();
        const entries = [];
        const usedNames = new Set();

        for (const rec of filtered) {
            const key = rec.proof?.storageKey;
            if (!key || !mongoose.Types.ObjectId.isValid(key)) continue;

            const chunks = [];
            await new Promise((resolve) => {
                const stream = bucket.openDownloadStream(new mongoose.Types.ObjectId(key));
                stream.on("data", chunk => chunks.push(chunk));
                stream.on("end", resolve);
                stream.on("error", resolve);
            });

            if (chunks.length === 0) continue;

            const facId = (rec.staff?.user?.facultyId || "STAFF").replace(/[^a-zA-Z0-9_-]/g, "");
            const cat = (rec.category || "Research").replace(/[^a-zA-Z0-9_-]/g, "_");
            const titleSlug = (rec.titleOfPaper || "Record").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
            const extMatch = (rec.proof.originalName || "").match(/\.[a-zA-Z0-9]+$/);
            const ext = extMatch ? extMatch[0] : ".bin";

            let fileName = `${facId}_${cat}_${titleSlug}${ext}`;
            let counter = 1;
            while (usedNames.has(fileName)) {
                fileName = `${facId}_${cat}_${titleSlug}_${counter}${ext}`;
                counter++;
            }
            usedNames.add(fileName);

            entries.push({ name: fileName, data: Buffer.concat(chunks) });
        }

        if (entries.length === 0) {
            return res.status(404).json({ message: "Proof files could not be read from storage" });
        }

        const zipBuffer = buildZipBuffer(entries);
        res.set({
            "Content-Type": "application/zip",
            "Content-Disposition": 'attachment; filename="research_proofs.zip"',
            "Content-Length": zipBuffer.length
        });
        return res.send(zipBuffer);
    } catch (error) {
        console.error("Bulk proof download error:", error.message);
        return res.status(500).json({ message: "Unable to download proof archive" });
    }
};

module.exports = {
    createStaff,
    getMyProfile,
    updateMyProfile,
    uploadMyProfilePhoto,
    getMyProfilePhoto,
    getAllStaff,
    getStaffById,
    adminUpdateStaff,
    updateStaffStatus,
    createResearchRecord,
    getMyResearchRecords,
    updateMyResearchStatus,
    updateMyResearchDetails,
    uploadResearchProof,
    getResearchProof,
    downloadFilteredProofs,
    getAllResearchRecords,
    getAdminResearchAnalytics,
    getResearchRecordById,
    getIndividualResearchReport,
    getDepartmentResearchReport,
    getAnnualResearchReport,
    deleteMyResearchRecord
};