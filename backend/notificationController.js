const { sql, connectDB } = require("./config/database");

// GET /api/notifications
async function getNotifications(req, res) {
    try {
        const pool = await connectDB();
        const userId = req.user.userId ?? req.user.UserID;

        // สร้างแจ้งเตือนงานใกล้ถึงกำหนด (ภายใน 24 ชั่วโมง)
        await pool.request()
            .input("userId", sql.Int, userId)
            .query(`
                INSERT INTO dbo.Notifications
                    (UserID, TaskID, Message, NotificationType, IsRead, CreatedAt)
                SELECT
                    t.UserID,
                    t.TaskID,
                    N'งาน "' + t.Title + N'" ใกล้ถึงกำหนดแล้ว',
                    'Upcoming',
                    0,
                    GETDATE()
                FROM dbo.Tasks t
                WHERE t.UserID = @userId
                  AND t.Status <> 'Completed'
                  AND t.DueDateTime IS NOT NULL
                  AND t.DueDateTime >= GETDATE()
                  AND t.DueDateTime <= DATEADD(HOUR, 24, GETDATE())
                  AND NOT EXISTS (
                      SELECT 1
                      FROM dbo.Notifications n
                      WHERE n.UserID = t.UserID
                        AND n.TaskID = t.TaskID
                        AND n.NotificationType = 'Upcoming'
                        AND n.CreatedAt >= DATEADD(HOUR, -24, GETDATE())
                  );
            `);

        // สร้างแจ้งเตือนงานเลยกำหนด
        await pool.request()
            .input("userId", sql.Int, userId)
            .query(`
                INSERT INTO dbo.Notifications
                    (UserID, TaskID, Message, NotificationType, IsRead, CreatedAt)
                SELECT
                    t.UserID,
                    t.TaskID,
                    N'งาน "' + t.Title + N'" เลยกำหนดส่งแล้ว',
                    'Overdue',
                    0,
                    GETDATE()
                FROM dbo.Tasks t
                WHERE t.UserID = @userId
                  AND t.Status <> 'Completed'
                  AND t.DueDateTime IS NOT NULL
                  AND t.DueDateTime < GETDATE()
                  AND NOT EXISTS (
                      SELECT 1
                      FROM dbo.Notifications n
                      WHERE n.UserID = t.UserID
                        AND n.TaskID = t.TaskID
                        AND n.NotificationType = 'Overdue'
                        AND n.CreatedAt >= DATEADD(HOUR, -24, GETDATE())
                  );
            `);

        const result = await pool.request()
            .input("userId", sql.Int, userId)
            .query(`
                SELECT TOP 50
                    NotificationID,
                    TaskID,
                    Message,
                    NotificationType,
                    IsRead,
                    CreatedAt
                FROM dbo.Notifications
                WHERE UserID = @userId
                ORDER BY CreatedAt DESC;
            `);

        res.json({
            success: true,
            notifications: result.recordset
        });

    } catch (error) {
        console.error("Get notifications error:", error);
        res.status(500).json({
            success: false,
            message: "ไม่สามารถโหลดการแจ้งเตือนได้"
        });
    }
}

// PATCH /api/notifications/:id/read
async function markAsRead(req, res) {
    try {
        const pool = await connectDB();
        const userId = req.user.userId ?? req.user.UserID;
        const notificationId = Number(req.params.id);

        if (!Number.isInteger(notificationId) || notificationId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Notification ID ไม่ถูกต้อง"
            });
        }

        const result = await pool.request()
            .input("id", sql.Int, notificationId)
            .input("userId", sql.Int, userId)
            .query(`
                UPDATE dbo.Notifications
                SET IsRead = 1
                WHERE NotificationID = @id
                  AND UserID = @userId;
            `);

        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({
                success: false,
                message: "ไม่พบการแจ้งเตือน"
            });
        }

        res.json({
            success: true,
            message: "อ่านการแจ้งเตือนแล้ว"
        });

    } catch (error) {
        console.error("Mark notification read error:", error);
        res.status(500).json({
            success: false,
            message: "ไม่สามารถอัปเดตการแจ้งเตือนได้"
        });
    }
}

// PATCH /api/notifications/read-all
async function markAllAsRead(req, res) {
    try {
        const pool = await connectDB();
        const userId = req.user.userId ?? req.user.UserID;

        await pool.request()
            .input("userId", sql.Int, userId)
            .query(`
                UPDATE dbo.Notifications
                SET IsRead = 1
                WHERE UserID = @userId
                  AND IsRead = 0;
            `);

        res.json({
            success: true,
            message: "อ่านการแจ้งเตือนทั้งหมดแล้ว"
        });

    } catch (error) {
        console.error("Mark all notifications read error:", error);
        res.status(500).json({
            success: false,
            message: "ไม่สามารถอัปเดตการแจ้งเตือนได้"
        });
    }
}

module.exports = {
    getNotifications,
    markAsRead,
    markAllAsRead
};
