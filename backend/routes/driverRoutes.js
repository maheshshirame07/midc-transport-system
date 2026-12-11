
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// 1. GET ALL DRIVERS
router.get("/", async (req, res) => {
    try {
        const [drivers] = await db.query(
            "SELECT * FROM drivers ORDER BY driver_id DESC"
        );

        res.status(200).json({
            success: true,
            count: drivers.length,
            data: drivers
        });
    } catch (error) {
        console.error("Fetch drivers error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to fetch drivers"
        });
    }
});

// 2. GET DRIVER BY ID
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid driver ID"
            });
        }

        const [drivers] = await db.query(
            "SELECT * FROM drivers WHERE driver_id = ?",
            [id]
        );

        if (drivers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Driver not found"
            });
        }

        res.status(200).json({
            success: true,
            data: drivers[0]
        });
    } catch (error) {
        console.error("Fetch driver error:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to fetch driver"
        });
    }
});

// 3. ADD NEW DRIVER
router.post("/", async (req, res) => {
    try {
        const {
            driver_name,
            phone,
            license_number,
            license_expiry
        } = req.body;

        if (
            typeof driver_name !== "string" ||
            !driver_name.trim() ||
            typeof phone !== "string" ||
            !phone.trim() ||
            typeof license_number !== "string" ||
            !license_number.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Driver name, phone and licence number are required"
            });
        }

        if (!/^[0-9+\-\s()]{7,15}$/.test(phone.trim())) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid phone number"
            });
        }

        if (
            license_expiry &&
            !/^\d{4}-\d{2}-\d{2}$/.test(license_expiry)
        ) {
            return res.status(400).json({
                success: false,
                message: "Licence expiry must use YYYY-MM-DD format"
            });
        }

        // TEMPORARY DATABASE DIAGNOSTIC
        const [dbInfo] = await db.query(
            "SELECT DATABASE() AS database_name"
        );

        console.log(
            "RENDER DATABASE NAME:",
            dbInfo[0].database_name
        );

        const [tableInfo] = await db.query(
            "SHOW CREATE TABLE drivers"
        );

        const schema = tableInfo[0]["Create Table"];

        console.log("RENDER DRIVER TABLE SCHEMA START");

        // Print schema in smaller pieces to avoid log truncation.
        for (let i = 0; i < schema.length; i += 500) {
            console.log(
                "SCHEMA PART:",
                schema.substring(i, i + 500)
            );
        }

        console.log("RENDER DRIVER TABLE SCHEMA END");

        // INSERT NEW DRIVER
        const [result] = await db.query(
            `INSERT INTO drivers
            (driver_name, phone, license_number, license_expiry)
            VALUES (?, ?, ?, ?)`,
            [
                driver_name.trim(),
                phone.trim(),
                license_number.trim().toUpperCase(),
                license_expiry || null
            ]
        );

        const [newDriver] = await db.query(
            "SELECT * FROM drivers WHERE driver_id = ?",
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: "Driver added successfully",
            data: newDriver[0]
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "This licence number is already registered"
            });
        }

        console.error("Add driver error:", error.message);
        console.error("Add driver error code:", error.code);

        res.status(500).json({
            success: false,
            message: "Unable to add driver"
        });
    }
});

// 4. UPDATE DRIVER
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid driver ID"
            });
        }

        const {
            driver_name,
            phone,
            license_number,
            license_expiry,
            status
        } = req.body;

        if (
            typeof driver_name !== "string" ||
            !driver_name.trim() ||
            typeof phone !== "string" ||
            !phone.trim() ||
            typeof license_number !== "string" ||
            !license_number.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Driver name, phone and licence number are required"
            });
        }

        if (!/^[0-9+\-\s()]{7,15}$/.test(phone.trim())) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid phone number"
            });
        }

        if (
            license_expiry &&
            !/^\d{4}-\d{2}-\d{2}$/.test(license_expiry)
        ) {
            return res.status(400).json({
                success: false,
                message: "Licence expiry must use YYYY-MM-DD format"
            });
        }

        // Trip assignment will control the on_trip status later.
        if (
            status !== undefined &&
            !["available", "inactive"].includes(status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Status must be available or inactive"
            });
        }

        const [existing] = await db.query(
            "SELECT * FROM drivers WHERE driver_id = ?",
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Driver not found"
            });
        }

        if (existing[0].status === "on_trip" && status === "inactive") {
            return res.status(409).json({
                success: false,
                message: "A driver on a trip cannot be deactivated"
            });
        }

        await db.query(
            `UPDATE drivers
             SET driver_name = ?,
                 phone = ?,
                 license_number = ?,
                 license_expiry = ?,
                 status = COALESCE(?, status)
             WHERE driver_id = ?`,
            [
                driver_name.trim(),
                phone.trim(),
                license_number.trim().toUpperCase(),
                license_expiry || null,
                status || null,
                id
            ]
        );

        const [updated] = await db.query(
            "SELECT * FROM drivers WHERE driver_id = ?",
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Driver updated successfully",
            data: updated[0]
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "This licence number is already registered"
            });
        }

        console.error("Update driver error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update driver"
        });
    }
});

// 5. DEACTIVATE DRIVER
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid driver ID"
            });
        }

        const [drivers] = await db.query(
            "SELECT * FROM drivers WHERE driver_id = ?",
            [id]
        );

        if (drivers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Driver not found"
            });
        }

        if (drivers[0].status === "on_trip") {
            return res.status(409).json({
                success: false,
                message: "A driver on a trip cannot be deactivated"
            });
        }

        await db.query(
            "UPDATE drivers SET status = 'inactive' WHERE driver_id = ?",
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Driver deactivated successfully"
        });

    } catch (error) {
        console.error("Deactivate driver error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to deactivate driver"
        });
    }
});

module.exports = router;
