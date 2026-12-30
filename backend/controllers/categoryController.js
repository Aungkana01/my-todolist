
const { sql, connectDB } = require("../config/database");

// แสดงหมวดหมู่ของผู้ใช้
async function getCategories(req, res) {
    try {
        const pool = await connectDB();

        const result = await pool.request()
            .input("userId", sql.Int, req.user.userId)
            .query(`
                SELECT
                    CategoryID,
                    CategoryName,
                    CreatedAt
                FROM dbo.Categories
                WHERE UserID = @userId
                ORDER BY CategoryName ASC
            `);

        res.json({
            message: "ดึงหมวดหมู่สำเร็จ",
            categories: result.recordset
        });

    } catch (error) {
        console.error("Get categories error:", error.message);

        res.status(500).json({
            message: "ไม่สามารถดึงหมวดหมู่ได้"
        });
    }
}

// สร้างหมวดหมู่
async function createCategory(req, res) {
    try {
        const { categoryName } = req.body;

        if (
            !categoryName ||
            typeof categoryName !== "string" ||
            !categoryName.trim()
        ) {
            return res.status(400).json({
                message: "กรุณาระบุชื่อหมวดหมู่"
            });
        }

        if (categoryName.trim().length > 100) {
            return res.status(400).json({
                message: "ชื่อหมวดหมู่ต้องไม่เกิน 100 ตัวอักษร"
            });
        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("userId", sql.Int, req.user.userId)
            .input("categoryName", sql.NVarChar(100), categoryName.trim())
            .query(`
                INSERT INTO dbo.Categories (UserID, CategoryName)
                OUTPUT INSERTED.*
                VALUES (@userId, @categoryName)
            `);

        res.status(201).json({
            message: "สร้างหมวดหมู่สำเร็จ",
            category: result.recordset[0]
        });

    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                message: "คุณมีหมวดหมู่นี้อยู่แล้ว"
            });
        }

        console.error("Create category error:", error.message);

        res.status(500).json({
            message: "ไม่สามารถสร้างหมวดหมู่ได้"
        });
    }
}

// แก้ไขชื่อหมวดหมู่
async function updateCategory(req, res) {
    try {
        const categoryId = Number(req.params.id);
        const { categoryName } = req.body;

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                message: "รหัสหมวดหมู่ไม่ถูกต้อง"
            });
        }

        if (
            !categoryName ||
            typeof categoryName !== "string" ||
            !categoryName.trim()
        ) {
            return res.status(400).json({
                message: "กรุณาระบุชื่อหมวดหมู่"
            });
        }

        if (categoryName.trim().length > 100) {
            return res.status(400).json({
                message: "ชื่อหมวดหมู่ต้องไม่เกิน 100 ตัวอักษร"
            });
        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("categoryId", sql.Int, categoryId)
            .input("userId", sql.Int, req.user.userId)
            .input("categoryName", sql.NVarChar(100), categoryName.trim())
            .query(`
                UPDATE dbo.Categories
                SET CategoryName = @categoryName
                OUTPUT INSERTED.*
                WHERE CategoryID = @categoryId
                  AND UserID = @userId
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: "ไม่พบหมวดหมู่หรือคุณไม่มีสิทธิ์แก้ไข"
            });
        }

        res.json({
            message: "แก้ไขหมวดหมู่สำเร็จ",
            category: result.recordset[0]
        });

    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                message: "คุณมีหมวดหมู่นี้อยู่แล้ว"
            });
        }

        console.error("Update category error:", error.message);

        res.status(500).json({
            message: "ไม่สามารถแก้ไขหมวดหมู่ได้"
        });
    }
}

// ลบหมวดหมู่
async function deleteCategory(req, res) {
    try {
        const categoryId = Number(req.params.id);

        if (!Number.isInteger(categoryId) || categoryId <= 0) {
            return res.status(400).json({
                message: "รหัสหมวดหมู่ไม่ถูกต้อง"
            });
        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("categoryId", sql.Int, categoryId)
            .input("userId", sql.Int, req.user.userId)
            .query(`
                DELETE FROM dbo.Categories
                OUTPUT DELETED.CategoryID
                WHERE CategoryID = @categoryId
                  AND UserID = @userId
            `);

        if (result.recordset.length === 0) {
            return res.status(404).json({
                message: "ไม่พบหมวดหมู่หรือคุณไม่มีสิทธิ์ลบ"
            });
        }

        res.json({
            message: "ลบหมวดหมู่สำเร็จ",
            categoryId: result.recordset[0].CategoryID
        });

    } catch (error) {
        console.error("Delete category error:", error.message);

        res.status(500).json({
            message: "ไม่สามารถลบหมวดหมู่ได้"
        });
    }
}

module.exports = {
    getCategories,
    createCategory,
    updateCategory,
    deleteCategory
};

