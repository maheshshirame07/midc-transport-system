
require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("../config/db");

async function createAdmin() {
    try {
        const fullName = process.env.ADMIN_NAME?.trim();
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD;

        if (!fullName || !email || !password) {
            throw new Error("Admin details are missing.");
        }

        if (password.length < 12) {
            throw new Error("Admin password must contain at least 12 characters.");
        }

        const [existing] = await db.query(
            "SELECT user_id FROM users WHERE email = ?",
            [email]
        );

        if (existing.length > 0) {
            throw new Error("An account with this email already exists.");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await db.query(
            `INSERT INTO users
             (full_name, email, password_hash, role, status)
             VALUES (?, ?, ?, 'admin', 'active')`,
            [fullName, email, passwordHash]
        );

        console.log("Administrator account created successfully.");

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

createAdmin();
