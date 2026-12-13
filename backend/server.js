
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const staffRoutes = require("./routes/staffRoutes");
const connectDB = require("./config/database");
const authRoutes = require("./routes/authRoutes");

const app = express();

console.log("RUNNING BACKEND DIRECTORY:", __dirname);
console.log(
    "LOADED STAFF CONTROLLER:",
    require.resolve("./controllers/staffController")
);
// CORS configuration
app.use(cors({
    origin: [
        "http://127.0.0.1:3001",
        "http://localhost:3001",
        "http://127.0.0.1:5173",
        "http://localhost:5173"
    ],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json());

app.get("/", (req, res) => {
    res.send("Server is working!");
});

// API routes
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
