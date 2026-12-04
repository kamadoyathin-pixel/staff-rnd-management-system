
const express = require("express");
const router = express.Router();

const {
    createStaff,
    getMyProfile,
    updateMyProfile,
    getAllStaff,
    getStaffById,
    adminUpdateStaff,
    updateStaffStatus
} = require("../controllers/staffController");

const {
    verifyToken,
    verifyAdmin
} = require("../middleware/authMiddleware");

// Admin-only staff creation
router.post("/", verifyToken, verifyAdmin, createStaff);

// Authenticated user views their own profile
router.get("/profile", verifyToken, getMyProfile);

// Staff updates their own profile
router.put("/profile", verifyToken, updateMyProfile);

// Admin-only: retrieve all staff profiles
router.get("/", verifyToken, verifyAdmin, getAllStaff);

// Admin-only: retrieve an individual staff profile
router.get("/:id", verifyToken, verifyAdmin, getStaffById);

router.put("/:id", verifyToken, verifyAdmin, adminUpdateStaff);

// Admin-only: activate or deactivate a staff account
router.patch("/:id/status", verifyToken, verifyAdmin, updateStaffStatus);

module.exports = router;
