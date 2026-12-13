const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const login = async (req, res) => {
    try {
        const { loginId, password } = req.body;

        // Check whether credentials were provided
        if (!loginId || !password) {
            return res.status(400).json({
                message: "Please enter your UID/email and password"
            });
        }

        // Find user using facultyID or email
        const user = await User.findOne({
            $or: [
                { facultyId: loginId },
                { email: loginId.toLowerCase() }
            ]
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid login credentials"
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                message: "Your account has been deactivated"
            });
        }


        // Compare entered password with stored hash
        const isMatch = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid login credentials"
            });
        }

        // Generate authentication token
        const token = jwt.sign(
            {
                userId: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        // Send successful response
        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                facultyId: user.facultyId,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const { facultyId, email, newPassword } = req.body;

        if (!facultyId || !email || !newPassword) {
            return res.status(400).json({
                message: "Please provide Faculty ID, email, and new password"
            });
        }

        if (typeof newPassword !== "string" || newPassword.length < 8) {
            return res.status(400).json({
                message: "New password must be at least 8 characters long"
            });
        }

        const user = await User.findOne({
            facultyId: String(facultyId).trim(),
            email: String(email).trim().toLowerCase()
        });

        if (!user) {
            return res.status(404).json({
                message: "No account found matching that Faculty ID and email"
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                message: "Your account has been deactivated"
            });
        }

        user.passwordHash = await bcrypt.hash(newPassword, 12);
        await user.save();

        return res.status(200).json({
            message: "Password reset successful. You can now log in."
        });
    } catch (error) {
        return res.status(500).json({
            message: "Server error",
            error: error.message
        });
    }
};

module.exports = { login, forgotPassword };