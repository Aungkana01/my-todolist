
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const { sql, connectDB } = require("./config/database");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

const taskRoutes = require("./routes/taskRoutes");
app.use("/api/tasks", taskRoutes);

const categoryRoutes = require("./routes/categoryRoutes");
app.use("/api/categories", categoryRoutes);

const dashboardRoutes = require("./routes/dashboardRoutes");
app.use("/api/dashboard", dashboardRoutes);

const notificationRoutes = require("./notificationRoutes");
app.use("/api/notifications", notificationRoutes);

// หน้าแรกสำหรับตรวจสอบ Backend
app.get("/", (req, res) => {
    res.json({
        message: "My To-Do List Backend is running!"
    });
});

// ตรวจสอบสถานะ Server
app.get("/api/health", (req, res) => {
    res.json({
        status: "OK",
        message: "Backend is working",
        timestamp: new Date().toISOString()
    });
});

// ตรวจสอบการเชื่อมต่อ Azure SQL
app.get("/api/db-test", async (req, res) => {
    try {
        const pool = await connectDB();
        const result = await pool.request().query(
            "SELECT 1 AS test, DB_NAME() AS databaseName"
        );

        res.json({
            status: "OK",
            message: "Azure SQL connected successfully",
            database: result.recordset[0].databaseName,
            test: result.recordset[0].test
        });

    } catch (error) {
        console.error("Database connection error:", error.message);

        res.status(500).json({
            status: "ERROR",
            message: "Cannot connect to Azure SQL Database"
        });
    }
});

// เริ่มต้น Server
app.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("My To-Do List Backend");
    console.log(`Server running at http://localhost:${PORT}`);
    console.log("--------------------------------");
});

// ปิดการเชื่อมต่อเมื่อหยุด Server
async function shutdown() {
    try {
        await sql.close();
        console.log("Database connection closed");
    } catch (error) {
        console.error("Error closing database:", error.message);
    }
    process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
