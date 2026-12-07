const multer = require("multer");

const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    },
    fileFilter: (req, file, cb) => {
        if (!allowedMimeTypes.includes(file.mimetype)) {
            return cb(new Error("Only JPG, PNG and WebP images are allowed"));
        }
        cb(null, true);
    }
});

const validateImageSignature = (buffer, mimeType) => {
    if (mimeType === "image/jpeg") {
        return buffer.length >= 3 &&
            buffer[0] === 0xFF &&
            buffer[1] === 0xD8 &&
            buffer[2] === 0xFF;
    }

    if (mimeType === "image/png") {
        return buffer.length >= 8 &&
            buffer.subarray(0, 8).equals(
                Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
            );
    }

    if (mimeType === "image/webp") {
        return buffer.length >= 12 &&
            buffer.toString("ascii", 0, 4) === "RIFF" &&
            buffer.toString("ascii", 8, 12) === "WEBP";
    }

    return false;
};

const uploadProfilePhoto = (req, res, next) => {
    upload.single("photo")(req, res, (error) => {
        if (error instanceof multer.MulterError) {
            return res.status(400).json({ message: error.message });
        }

        if (error) {
            return res.status(400).json({ message: error.message });
        }

        if (!req.file) {
            return res.status(400).json({ message: "Profile photo file is required" });
        }

        if (!validateImageSignature(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({
                message: "File content does not match an allowed image format"
            });
        }

        next();
    });
};

module.exports = uploadProfilePhoto;
