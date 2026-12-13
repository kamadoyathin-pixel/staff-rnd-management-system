const express = require("express");
const router = express.Router();

const { login, forgotPassword } = require("../controllers/authController");

// Login API
router.post("/login", login);

// Self-service Forgot Password API
router.post("/forgot-password", forgotPassword);

module.exports = router;