
const express = require("express");
const router = express.Router();

const {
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
    uploadResearchProof: uploadResearchProofController,
    getResearchProof,
    downloadFilteredProofs,
    getAllResearchRecords,
    getAdminResearchAnalytics,
    getResearchRecordById,
    deleteMyResearchRecord,
    getIndividualResearchReport,
    getDepartmentResearchReport,
    getAnnualResearchReport
} = require("../controllers/staffController");

const uploadResearchProof = require("../middleware/researchProofUpload");
const uploadProfilePhoto = require("../middleware/profilePhotoUpload");

const {
    verifyToken,
    verifyAdmin
} = require("../middleware/authMiddleware");

// Admin-only staff creation
router.post("/", verifyToken, verifyAdmin, createStaff);

// Admin-only: retrieve all staff profiles
router.get("/", verifyToken, verifyAdmin, getAllStaff);

// Staff research submission
router.post(
    "/research",
    verifyToken,
    createResearchRecord
);

// Retrieve logged-in staff member's research records
router.get(
    "/research",
    verifyToken,
    getMyResearchRecords
);


router.get(
    "/research/all",
    verifyToken,
    verifyAdmin,
    getAllResearchRecords
);

// Admin-only: institution-wide research analytics
router.get(
    "/research/analytics",
    verifyToken,
    verifyAdmin,
    getAdminResearchAnalytics
);

// Admin-only: download filtered proofs as a ZIP archive
router.get(
    "/research/proofs/download",
    verifyToken,
    verifyAdmin,
    downloadFilteredProofs
);

// Admin-only: individual staff research report
router.get(
    "/reports/individual/:staffId",
    verifyToken,
    verifyAdmin,
    getIndividualResearchReport
);

// Admin-only: department-wise research report
router.get(
    "/reports/department",
    verifyToken,
    verifyAdmin,
    getDepartmentResearchReport
);

// Admin-only: annual research report
router.get(
    "/reports/annual",
    verifyToken,
    verifyAdmin,
    getAnnualResearchReport
);

router.delete(
    "/research/:id",
    verifyToken,
    deleteMyResearchRecord
);

// Admin-only: retrieve an individual research record
router.get(
    "/research/admin/:id",
    verifyToken,
    verifyAdmin,
    getResearchRecordById
);

router.patch(
    "/research/:id/status",
    verifyToken,
    updateMyResearchStatus
);

router.put(
    "/research/:id/details",
    verifyToken,
    updateMyResearchDetails
);

// Staff uploads proof for their own research record
router.post(
    "/research/:id/proof",
    verifyToken,
    uploadResearchProof,
    uploadResearchProofController
);

// Staff and admin retrieve research proof
router.get(
    "/research/:id/proof",
    verifyToken,
    getResearchProof
);



// Authenticated user views their own profile
router.get("/profile", verifyToken, getMyProfile);

// Staff and admin upload or view their own profile photo
router.post("/profile/photo", verifyToken, uploadProfilePhoto, uploadMyProfilePhoto);
router.get("/profile/photo", verifyToken, getMyProfilePhoto);

// Staff updates their own profile
router.put("/profile", verifyToken, updateMyProfile);

// Admin-only: retrieve an individual staff profile
router.get("/:id", verifyToken, verifyAdmin, getStaffById);

router.put("/:id", verifyToken, verifyAdmin, adminUpdateStaff);

// Admin-only: activate or deactivate a staff account
router.patch("/:id/status", verifyToken, verifyAdmin, updateStaffStatus);

module.exports = router;
