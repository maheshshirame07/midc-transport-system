
require("dotenv").config();

const bcrypt = require("bcryptjs");
const db = require("../config/db");

async function createOperationalUser() {
    try {
        const name = process.env.USER_NAME?.trim();
        const email = process.env.USER_EMAIL?.trim().toLowerCase();
        const password = process.env.USER_PASSWORD;
        const role = process.env.USER_ROLE;

        if (!name || !email || !password || !role) {
            throw new Error("All user details are required.");
        }

        if (!["manager", "staff"].includes(role)) {
            throw new Error("Role must be manager or staff.");
        }

        if (password.length < 12) {
            throw new Error("Password must contain at least 12 characters.");
        }

        const [existing] = await db.query(
            "SELECT user_id FROM users WHERE email = ?",
            [email]
        );

        if (existing.length > 0) {
            throw new Error("This email already exists.");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await db.query(
            `INSERT INTO users
             (full_name, email, password_hash, role, status)
             VALUES (?, ?, ?, ?, 'active')`,
            [name, email, passwordHash, role]
        );

        console.log("--------------------------------");
        console.log("User created successfully!");
        console.log("User ID:", result.insertId);
        console.log("Name:", name);
        console.log("Email:", email);
        console.log("Role:", role);
        console.log("Status: active");
        console.log("--------------------------------");

    } catch (error) {
        console.error("User creation failed:", error.message);
        process.exitCode = 1;

    } finally {
        await db.end();
    }
}

createOperationalUser();
