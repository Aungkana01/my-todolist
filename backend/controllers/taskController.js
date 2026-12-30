
const { sql, connectDB } = require("../config/database");

const validPriorities = ["Low", "Medium", "High", "Urgent"];
const validStatuses = ["Pending", "In Progress", "Completed"];

// ตรวจสอบข้อมูลหมวดหมู่ว่าเป็นของผู้ใช้คนนี้หรือไม่
async function validateCategory(pool, categoryID, userId) {
    if (categoryID === null || categoryID === undefined || categoryID === "") {
        return true;
    }

    const result = await pool.request()
        .input("categoryId", sql.Int, categoryID)
        .input("userId", sql.Int, userId)
        .query(`
            SELECT CategoryID
            FROM dbo.Categories
            WHERE CategoryID = @categoryId
              AND UserID = @userId
        `);

    return result.recordset.length > 0;
}

// แสดงรายการงานของผู้ใช้
async function getTasks(req, res) {
    try {
        const pool = await connectDB();

        const result = await pool.request()
            .input("userId", sql.Int, req.user.userId)
            .query(`
                SELECT
                    TaskID, Title, Description, DueDateTime,
                    Priority, Status, CategoryID,
                    CreatedAt, UpdatedAt, CompletedAt
                FROM dbo.Tasks
                WHERE UserID = @userId
                ORDER BY CreatedAt DESC
            `);

        res.json({
            message: "ดึงรายการงานสำเร็จ",
            tasks: result.recordset
        });

    } catch (error) {
        console.error("Get tasks error:", error.message);
        res.status(500).json({
            message: "ไม่สามารถดึงรายการงานได้"
        });
    }
}

// เพิ่มงานใหม่
async function createTask(req, res) {
    try {
        const {
            title, description, dueDateTime, priority, categoryID
        } = req.body;

        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                message: "กรุณาระบุชื่องาน"
            });
        }

        if (title.trim().length > 255) {
            return res.status(400).json({
                message: "ชื่องานต้องไม่เกิน 255 ตัวอักษร"
            });
        }

        const selectedPriority = priority || "Medium";

        if (!validPriorities.includes(selectedPriority)) {
            return res.status(400).json({
                message: "ระดับความสำคัญไม่ถูกต้อง"
            });
        }

        const pool = await connectDB();

        if (!(await validateCategory(pool, categoryID, req.user.userId))) {
            return res.status(400).json({
                message: "ไม่พบหมวดหมู่หรือคุณไม่มีสิทธิ์ใช้งาน"
            });
        }

        const result = await pool.request()
            .input("userId", sql.Int, req.user.userId)
            .input("title", sql.NVarChar(255), title.trim())
            .input("description", sql.NVarChar(sql.MAX), description || null)
            .input("dueDateTime", sql.DateTime2, dueDateTime || null)
            .input("priority", sql.NVarChar(20), selectedPriority)
            .input("categoryID", sql.Int, categoryID || null)
            .query(`
                INSERT INTO dbo.Tasks
                    (UserID, Title, Description, DueDateTime, Priority, CategoryID, Status)
                OUTPUT INSERTED.*
                VALUES
                    (@userId, @title, @description, @dueDateTime, @priority, @categoryID, 'Pending')
            `);

        res.status(201).json({
            message: "เพิ่มงานสำเร็จ",
            task: result.recordset[0]
        });

    } catch (error) {
        console.error("Create task error:", error.message);
        res.status(500).json({
            message: "ไม่สามารถเพิ่มงานได้"
        });
    }
}

// แก้ไขงาน
async function updateTask(req, res) {
    try {
        const taskId = Number(req.params.id);
        const {
            title, description, dueDateTime, priority, status, categoryID
        } = req.body;

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                message: "รหัสงานไม่ถูกต้อง"
            });
        }

        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                message: "กรุณาระบุชื่องาน"
            });
        }

        if (title.trim().length > 255) {
            return res.status(400).json({
                message: "ชื่องานต้องไม่เกิน 255 ตัวอักษร"
            });
        }

        if (!validPriorities.includes(priority)) {
            return res.status(400).json({
                message: "ระดับความสำคัญไม่ถูกต้อง"
            });
        }

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                message: "สถานะงานไม่ถูกต้อง"
            });
        }

        const pool = await connectDB();

        if (!(await validateCategory(pool, categoryID, req.user.userId))) {
            return res.status(400).json({
                message: "ไม่พบหมวดหมู่หรือคุณไม่มีสิทธิ์ใช้งาน"
            });
        }

        const result = await pool.request()
            .input("taskId", sql.Int, taskId)
            .input("userId", sql.Int, req.user.userId)
            .input("title", sql.NVarChar(255), title.trim())
            .input("description", sql.NVarChar(sql.MAX), description || null)
            .input("dueDateTime", sql.DateTime2, dueDateTime || null)
            .input("priority", sql.NVarChar(20), priority)
            .input("status", sql.NVarChar(20), status)
            .input("categoryID", sql.Int, categoryID || null)
            .query(`
                UPDATE dbo.Tasks
                SET
                    Title = @title,
                    Description = @description,
                    DueDateTime = @dueDateTime,
                    Priority = @priority,
                    Status = @status,
                    CategoryID = @categoryID,
                    UpdatedAt = SYSUTCDATETIME(),
                    CompletedAt = CASE
                        WHEN @status = 'Completed'
                            THEN COALESCE(CompletedAt, SYSUTCDATETIME())
                        ELSE NULL
                    END
                OUTPUT INSERTED.*
                WHERE TaskID = @taskId
                  AND UserID = @userId
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: "ไม่พบงานหรือคุณไม่มีสิทธิ์แก้ไขงานนี้"
            });
        }

        res.json({
            message: "แก้ไขงานสำเร็จ",
            task: result.recordset[0]
        });

    } catch (error) {
        console.error("Update task error:", error.message);
        res.status(500).json({
            message: "ไม่สามารถแก้ไขงานได้"
        });
    }
}

// ลบงาน
async function deleteTask(req, res) {
    try {
        const taskId = Number(req.params.id);

        if (!Number.isInteger(taskId) || taskId <= 0) {
            return res.status(400).json({
                message: "รหัสงานไม่ถูกต้อง"
            });
        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("taskId", sql.Int, taskId)
            .input("userId", sql.Int, req.user.userId)
            .query(`
                DELETE FROM dbo.Tasks
                OUTPUT DELETED.TaskID
                WHERE TaskID = @taskId
                  AND UserID = @userId
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: "ไม่พบงานหรือคุณไม่มีสิทธิ์ลบงานนี้"
            });
        }

        res.json({
            message: "ลบงานสำเร็จ",
            taskId: result.recordset[0].TaskID
        });

    } catch (error) {
        console.error("Delete task error:", error.message);
        res.status(500).json({
            message: "ไม่สามารถลบงานได้"
        });
    }
}

module.exports = {
    getTasks,
    createTask,
    updateTask,
    deleteTask
};
