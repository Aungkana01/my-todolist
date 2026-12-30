
const { sql, connectDB } = require("../config/database");

// สรุปข้อมูล Dashboard ของผู้ใช้ที่เข้าสู่ระบบ
async function getDashboard(req, res) {
    try {
        const pool = await connectDB();

        const result = await pool.request()
            .input("userId", sql.Int, req.user.userId)
            .query(`
                -- สรุปจำนวนงาน
                SELECT
                    COUNT(*) AS TotalTasks,

                    SUM(CASE
                        WHEN Status = 'Pending' THEN 1
                        ELSE 0
                    END) AS PendingTasks,

                    SUM(CASE
                        WHEN Status = 'In Progress' THEN 1
                        ELSE 0
                    END) AS InProgressTasks,

                    SUM(CASE
                        WHEN Status = 'Completed' THEN 1
                        ELSE 0
                    END) AS CompletedTasks,

                    SUM(CASE
                        WHEN Priority = 'Low' THEN 1
                        ELSE 0
                    END) AS LowTasks,

                    SUM(CASE
                        WHEN Priority = 'Medium' THEN 1
                        ELSE 0
                    END) AS MediumTasks,

                    SUM(CASE
                        WHEN Priority = 'High' THEN 1
                        ELSE 0
                    END) AS HighTasks,

                    SUM(CASE
                        WHEN Priority = 'Urgent' THEN 1
                        ELSE 0
                    END) AS UrgentTasks

                FROM dbo.Tasks
                WHERE UserID = @userId;

                -- จำนวนงานแยกตามหมวดหมู่
                SELECT
                    c.CategoryID,
                    c.CategoryName,
                    COUNT(t.TaskID) AS TaskCount
                FROM dbo.Categories c
                LEFT JOIN dbo.Tasks t
                    ON c.CategoryID = t.CategoryID
                    AND t.UserID = @userId
                WHERE c.UserID = @userId
                GROUP BY c.CategoryID, c.CategoryName
                ORDER BY c.CategoryName ASC;
            `);

        res.json({
            message: "ดึงข้อมูล Dashboard สำเร็จ",
            summary: result.recordsets[0][0],
            categories: result.recordsets[1]
        });

    } catch (error) {
        console.error("Dashboard error:", error.message);

        res.status(500).json({
            message: "ไม่สามารถดึงข้อมูล Dashboard ได้"
        });
    }
}

module.exports = { getDashboard };
