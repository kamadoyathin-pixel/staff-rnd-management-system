require("dotenv").config();
const staffRoutes = require("./routes/staffRoutes");
const express = require("express");
const connectDB = require("./config/database");
const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
    res.send("Server is working!");
});

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/staff", staffRoutes);

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();