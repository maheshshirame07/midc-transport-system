
const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../config/db");

const router = express.Router();

const validId = (value) =>
    /^[1-9]\d*$/.test(String(value));

const ALLOWED_ROLES = ["manager", "staff"];
const ALLOWED_STATUSES = ["active", "inactive"];

// ========================================
// GET ALL USERS
// ========================================

router.get("/", async (req, res) => {
    try {
        const [users] = await db.query(
            `SELECT user_id, full_name, email, role, status, created_at
             FROM users
             ORDER BY user_id DESC`
        );

        res.json({
            success: true,
            count: users.length,
            data: users
        });

    } catch (error) {
        console.error("Fetch users error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch users."
        });
    }
});

// ========================================
// CREATE MANAGER OR STAFF ACCOUNT
// ========================================

router.post("/", async (req, res) => {
    try {
        const { full_name, email, password, role } = req.body;

        if (
            typeof full_name !== "string" ||
            !full_name.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required."
            });
        }

        if (full_name.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name cannot exceed 100 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (
            normalizedEmail.length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid email address."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 6 characters."
            });
        }

        if (!ALLOWED_ROLES.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Only Manager and Staff accounts can be created here."
            });
        }

        const [existing] = await db.query(
            "SELECT user_id FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email address already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await db.query(
            `INSERT INTO users
             (full_name, email, password_hash, role, status)
             VALUES (?, ?, ?, ?, 'active')`,
            [
                full_name.trim(),
                normalizedEmail,
                passwordHash,
                role
            ]
        );

        const [newUsers] = await db.query(
            `SELECT user_id, full_name, email, role, status, created_at
             FROM users
             WHERE user_id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: "User created successfully.",
            data: newUsers[0]
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Email address already exists."
            });
        }

        console.error("Create user error:", {
            message: error.message,
            code: error.code,
            errno: error.errno,
            sqlState: error.sqlState,
            sqlMessage: error.sqlMessage
        });

        res.status(500).json({
            success: false,
            message: "Unable to create user."
        });
    }
});

// ========================================
// UPDATE USER ROLE
// ========================================

router.patch("/:id/role", async (req, res) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!validId(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid user ID."
        });
    }

    if (!ALLOWED_ROLES.includes(role)) {
        return res.status(400).json({
            success: false,
            message: "Role must be manager or staff."
        });
    }

    if (Number(id) === Number(req.user.user_id)) {
        return res.status(400).json({
            success: false,
            message: "You cannot change your own role."
        });
    }

    try {
        const [result] = await db.query(
            `UPDATE users
             SET role = ?
             WHERE user_id = ?
             AND role IN ('manager', 'staff')`,
            [role, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Manager or Staff account not found."
            });
        }

        res.json({
            success: true,
            message: "User role updated successfully."
        });

    } catch (error) {
        console.error("Update user role error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update user role."
        });
    }
});

// ========================================
// PERMANENTLY DELETE INACTIVE MANAGER OR STAFF
// ========================================

router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    if (!validId(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid user ID."
        });
    }

    if (Number(id) === Number(req.user.user_id)) {
        return res.status(400).json({
            success: false,
            message: "You cannot delete your own account."
        });
    }

    try {
        const [result] = await db.query(
            `DELETE FROM users
             WHERE user_id = ?
               AND status = 'inactive'
               AND role IN ('manager', 'staff')`,
            [id]
        );

        if (result.affectedRows === 0) {
            const [existing] = await db.query(
                `SELECT status, role
                 FROM users
                 WHERE user_id = ?`,
                [id]
            );

            if (existing.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "User account not found."
                });
            }

            if (existing[0].role === "admin") {
                return res.status(403).json({
                    success: false,
                    message: "Administrator accounts cannot be deleted."
                });
            }

            return res.status(409).json({
                success: false,
                message: "Only inactive accounts can be permanently deleted."
            });
        }

        return res.json({
            success: true,
            message: "Inactive user account permanently deleted."
        });

    } catch (error) {
        console.error("Delete user error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to delete user."
        });
    }
});

// ========================================
// ACTIVATE OR DEACTIVATE USER
// ========================================

router.patch("/:id/status", async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!validId(id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid user ID."
        });
    }

    if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Status must be active or inactive."
        });
    }

    if (Number(id) === Number(req.user.user_id)) {
        return res.status(400).json({
            success: false,
            message: "You cannot deactivate your own account."
        });
    }

    try {
        const [result] = await db.query(
            `UPDATE users
             SET status = ?
             WHERE user_id = ?
             AND role IN ('manager', 'staff')`,
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Manager or Staff account not found."
            });
        }

        res.json({
            success: true,
            message: `User ${status} successfully.`
        });

    } catch (error) {
        console.error("Update user status error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update user status."
        });
    }
});

module.exports = router;
