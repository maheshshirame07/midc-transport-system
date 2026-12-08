
const express = require("express");
const router = express.Router();

const db = require("../config/db");

// 1. GET ALL VEHICLES
router.get("/", async (req, res) => {
    try {
        const [vehicles] = await db.query(
            "SELECT * FROM vehicles ORDER BY vehicle_id DESC"
        );

        res.status(200).json({
            success: true,
            count: vehicles.length,
            data: vehicles
        });

    } catch (error) {
        console.error("Fetch vehicles error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch vehicles"
        });
    }
});


// 2. GET VEHICLE BY ID
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid vehicle ID"
            });
        }

        const [vehicles] = await db.query(
            "SELECT * FROM vehicles WHERE vehicle_id = ?",
            [id]
        );

        if (vehicles.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Vehicle not found"
            });
        }

        res.status(200).json({
            success: true,
            data: vehicles[0]
        });

    } catch (error) {
        console.error("Fetch vehicle error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch vehicle"
        });
    }
});


// 3. ADD NEW VEHICLE
router.post("/", async (req, res) => {
    try {
        const {
            registration_number,
            vehicle_type,
            capacity,
            capacity_unit,
            model
        } = req.body;

        if (
            typeof registration_number !== "string" ||
            !registration_number.trim() ||
            typeof vehicle_type !== "string" ||
            !vehicle_type.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Registration number and vehicle type are required"
            });
        }

        if (
            capacity !== undefined &&
            capacity !== null &&
            (!Number.isFinite(Number(capacity)) || Number(capacity) < 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Capacity must be a valid non-negative number"
            });
        }

        const registration = registration_number.trim().toUpperCase();
        const type = vehicle_type.trim();

        const [result] = await db.query(
            `INSERT INTO vehicles
            (registration_number, vehicle_type, capacity, capacity_unit, model)
            VALUES (?, ?, ?, ?, ?)`,
            [
                registration,
                type,
                capacity ?? null,
                capacity_unit?.trim() || "TON",
                model?.trim() || null
            ]
        );

        const [newVehicle] = await db.query(
            "SELECT * FROM vehicles WHERE vehicle_id = ?",
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: "Vehicle added successfully",
            data: newVehicle[0]
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Registration number already exists"
            });
        }

        console.error("Add vehicle error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to add vehicle"
        });
    }
});


// 4. UPDATE VEHICLE
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid vehicle ID"
            });
        }

        const {
            registration_number,
            vehicle_type,
            capacity,
            capacity_unit,
            model,
            status
        } = req.body;

        const allowedStatuses = [
            "available",
            "on_trip",
            "maintenance",
            "inactive"
        ];

        if (
            typeof registration_number !== "string" ||
            !registration_number.trim() ||
            typeof vehicle_type !== "string" ||
            !vehicle_type.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Registration number and vehicle type are required"
            });
        }

        if (
            capacity !== undefined &&
            capacity !== null &&
            (!Number.isFinite(Number(capacity)) || Number(capacity) < 0)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid capacity"
            });
        }

        if (status !== undefined && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid vehicle status"
            });
        }

        const [existing] = await db.query(
            "SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?",
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Vehicle not found"
            });
        }

        await db.query(
            `UPDATE vehicles
            SET registration_number = ?,
                vehicle_type = ?,
                capacity = ?,
                capacity_unit = ?,
                model = ?,
                status = COALESCE(?, status)
            WHERE vehicle_id = ?`,
            [
                registration_number.trim().toUpperCase(),
                vehicle_type.trim(),
                capacity ?? null,
                capacity_unit?.trim() || "TON",
                model?.trim() || null,
                status ?? null,
                id
            ]
        );

        const [updated] = await db.query(
            "SELECT * FROM vehicles WHERE vehicle_id = ?",
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Vehicle updated successfully",
            data: updated[0]
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Registration number already exists"
            });
        }

        console.error("Update vehicle error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to update vehicle"
        });
    }
});


// 5. SAFELY DEACTIVATE VEHICLE
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid vehicle ID"
            });
        }

        const [vehicles] = await db.query(
            "SELECT vehicle_id, status FROM vehicles WHERE vehicle_id = ?",
            [id]
        );

        if (vehicles.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Vehicle not found"
            });
        }

        if (vehicles[0].status === "on_trip") {
            return res.status(409).json({
                success: false,
                message: "Cannot deactivate a vehicle currently on a trip"
            });
        }

        await db.query(
            "UPDATE vehicles SET status = 'inactive' WHERE vehicle_id = ?",
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Vehicle deactivated successfully"
        });

    } catch (error) {
        console.error("Deactivate vehicle error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to deactivate vehicle"
        });
    }
});

module.exports = router;
