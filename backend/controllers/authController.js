
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { sql, connectDB } = require("../config/database");

// สมัครสมาชิก
async function register(req, res) {
    try {
        const { fullName, email, password } = req.body;

        if (!fullName || !email || !password) {
            return res.status(400).json({
                message: "กรุณากรอกชื่อ อีเมล และรหัสผ่านให้ครบ"
            });
        }

        const cleanName = fullName.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length > 150 || cleanEmail.length > 255) {
            return res.status(400).json({
                message: "ชื่อหรืออีเมลยาวเกินกำหนด"
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                message: "รูปแบบอีเมลไม่ถูกต้อง"
            });
        }

        if (typeof password !== "string" || password.length < 8 || password.length > 72) {
            return res.status(400).json({
                message: "รหัสผ่านต้องมีความยาว 8-72 ตัวอักษร"
            });
        }

        const pool = await connectDB();

        // ตรวจสอบอีเมลซ้ำ
        const existingUser = await pool.request()
            .input("email", sql.NVarChar(255), cleanEmail)
            .query(`
                SELECT UserID
                FROM dbo.Users
                WHERE Email = @email
            `);

        if (existingUser.recordset.length > 0) {
            return res.status(409).json({
                message: "อีเมลนี้ถูกใช้งานแล้ว"
            });
        }

        // Hash รหัสผ่านก่อนบันทึก
        const passwordHash = await bcrypt.hash(password, 12);

        const result = await pool.request()
            .input("fullName", sql.NVarChar(150), cleanName)
            .input("email", sql.NVarChar(255), cleanEmail)
            .input("passwordHash", sql.NVarChar(255), passwordHash)
            .query(`
                INSERT INTO dbo.Users
                    (FullName, Email, PasswordHash, IsActive)
                OUTPUT
                    INSERTED.UserID,
                    INSERTED.FullName,
                    INSERTED.Email,
                    INSERTED.CreatedAt
                VALUES
                    (@fullName, @email, @passwordHash, 1)
            `);

        return res.status(201).json({
            message: "สมัครสมาชิกสำเร็จ",
            user: result.recordset[0]
        });

    } catch (error) {
        if (error.number === 2627 || error.number === 2601) {
            return res.status(409).json({
                message: "อีเมลนี้ถูกใช้งานแล้ว"
            });
        }

        console.error("Register error:", error.message);

        return res.status(500).json({
            message: "เกิดข้อผิดพลาดในการสมัครสมาชิก"
        });
    }
}

// เข้าสู่ระบบ
async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "กรุณากรอกอีเมลและรหัสผ่าน"
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const pool = await connectDB();

        const result = await pool.request()
            .input("email", sql.NVarChar(255), cleanEmail)
            .query(`
                SELECT
                    UserID,
                    FullName,
                    Email,
                    PasswordHash,
                    IsActive
                FROM dbo.Users
                WHERE Email = @email
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({
                message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง"
            });
        }

        const user = result.recordset[0];

        if (!user.IsActive) {
            return res.status(403).json({
                message: "บัญชีนี้ยังไม่พร้อมใช้งาน"
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.PasswordHash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "อีเมลหรือรหัสผ่านไม่ถูกต้อง"
            });
        }

        const token = jwt.sign(
            { userId: user.UserID },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        return res.json({
            message: "เข้าสู่ระบบสำเร็จ",
            token,
            user: {
                userID: user.UserID,
                fullName: user.FullName,
                email: user.Email
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            message: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ"
        });
    }
}

module.exports = { register, login };
