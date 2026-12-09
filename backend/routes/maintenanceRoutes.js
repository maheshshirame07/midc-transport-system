
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const MAINTENANCE_STATUSES = [
  "scheduled",
  "in_progress",
  "completed"
];

const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

const isValidDate = (date) =>
  typeof date === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  !Number.isNaN(Date.parse(`${date}T00:00:00`)) &&
  new Date(`${date}T00:00:00`).toISOString().slice(0, 10) === date;

// GET all maintenance records
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        m.*,
        v.registration_number,
        v.vehicle_type,
        v.model,
        v.status AS vehicle_status
      FROM maintenance m
      INNER JOIN vehicles v ON m.vehicle_id = v.vehicle_id
      ORDER BY m.maintenance_id DESC
    `);

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get maintenance error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch maintenance records."
    });
  }
});

// GET maintenance records for one vehicle
router.get("/vehicle/:vehicleId", async (req, res) => {
  try {
    const { vehicleId } = req.params;

    if (!isValidId(vehicleId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle ID."
      });
    }

    const [vehicle] = await db.query(
      "SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?",
      [vehicleId]
    );

    if (vehicle.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found."
      });
    }

    const [rows] = await db.query(
      `SELECT * FROM maintenance
       WHERE vehicle_id = ?
       ORDER BY service_date DESC, maintenance_id DESC`,
      [vehicleId]
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get vehicle maintenance error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch vehicle maintenance records."
    });
  }
});

// GET one maintenance record
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ID."
      });
    }

    const [rows] = await db.query(
      `SELECT
        m.*,
        v.registration_number,
        v.vehicle_type,
        v.model
       FROM maintenance m
       INNER JOIN vehicles v ON m.vehicle_id = v.vehicle_id
       WHERE m.maintenance_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Maintenance record not found."
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error("Get maintenance record error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch maintenance record."
    });
  }
});

// CREATE maintenance record
router.post("/", async (req, res) => {
  try {
    const {
      vehicle_id,
      service_date,
      description,
      cost
    } = req.body;

    if (!vehicle_id || !isValidId(vehicle_id)) {
      return res.status(400).json({
        success: false,
        message: "A valid vehicle ID is required."
      });
    }

    if (!isValidDate(service_date)) {
      return res.status(400).json({
        success: false,
        message: "A valid service date in YYYY-MM-DD format is required."
      });
    }

    if (cost !== undefined && cost !== null &&
        (cost === "" || !Number.isFinite(Number(cost)) || Number(cost) < 0)) {
      return res.status(400).json({
        success: false,
        message: "Maintenance cost must be zero or greater."
      });
    }

    const [vehicles] = await db.query(
      "SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?",
      [vehicle_id]
    );

    if (vehicles.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found."
      });
    }

    const [result] = await db.query(
      `INSERT INTO maintenance
       (vehicle_id, service_date, description, cost)
       VALUES (?, ?, ?, ?)`,
      [
        vehicle_id,
        service_date,
        description?.trim() || null,
        cost === undefined || cost === null || cost === "" ? 0 : Number(cost)
      ]
    );

    const [created] = await db.query(
      `SELECT m.*, v.registration_number, v.vehicle_type, v.model
       FROM maintenance m
       INNER JOIN vehicles v ON m.vehicle_id = v.vehicle_id
       WHERE m.maintenance_id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: "Maintenance record created successfully.",
      data: created[0]
    });
  } catch (error) {
    console.error("Create maintenance error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to create maintenance record."
    });
  }
});

// UPDATE maintenance details
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { vehicle_id, service_date, description, cost } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ID."
      });
    }

    if (!vehicle_id || !isValidId(vehicle_id)) {
      return res.status(400).json({
        success: false,
        message: "A valid vehicle ID is required."
      });
    }

    if (!isValidDate(service_date)) {
      return res.status(400).json({
        success: false,
        message: "A valid service date in YYYY-MM-DD format is required."
      });
    }

    if (cost !== undefined && cost !== null &&
        (cost === "" || !Number.isFinite(Number(cost)) || Number(cost) < 0)) {
      return res.status(400).json({
        success: false,
        message: "Maintenance cost must be zero or greater."
      });
    }

    const [existing] = await db.query(
      "SELECT * FROM maintenance WHERE maintenance_id = ?",
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Maintenance record not found."
      });
    }

    const [vehicles] = await db.query(
      "SELECT vehicle_id FROM vehicles WHERE vehicle_id = ?",
      [vehicle_id]
    );

    if (vehicles.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found."
      });
    }

    if (existing[0].maintenance_status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Completed maintenance records cannot be edited."
      });
    }

    await db.query(
      `UPDATE maintenance
       SET vehicle_id = ?,
           service_date = ?,
           description = ?,
           cost = ?
       WHERE maintenance_id = ?`,
      [
        vehicle_id,
        service_date,
        description?.trim() || null,
        cost === undefined || cost === null || cost === "" ? 0 : Number(cost),
        id
      ]
    );

    const [updated] = await db.query(
      `SELECT m.*, v.registration_number, v.vehicle_type, v.model
       FROM maintenance m
       INNER JOIN vehicles v ON m.vehicle_id = v.vehicle_id
       WHERE m.maintenance_id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: "Maintenance record updated successfully.",
      data: updated[0]
    });
  } catch (error) {
    console.error("Update maintenance error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update maintenance record."
    });
  }
});

// UPDATE maintenance status
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { maintenance_status } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance ID."
      });
    }

    if (!MAINTENANCE_STATUSES.includes(maintenance_status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance status."
      });
    }

    const [rows] = await db.query(
      "SELECT * FROM maintenance WHERE maintenance_id = ?",
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Maintenance record not found."
      });
    }

    const currentStatus = rows[0].maintenance_status;

    const allowedTransitions = {
      scheduled: ["in_progress"],
      in_progress: ["completed"],
      completed: []
    };

    if (!allowedTransitions[currentStatus].includes(maintenance_status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change maintenance status from ${currentStatus} to ${maintenance_status}.`
      });
    }

    await db.query(
      "UPDATE maintenance SET maintenance_status = ? WHERE maintenance_id = ?",
      [maintenance_status, id]
    );

    const [updated] = await db.query(
      `SELECT m.*, v.registration_number, v.vehicle_type, v.model
       FROM maintenance m
       INNER JOIN vehicles v ON m.vehicle_id = v.vehicle_id
       WHERE m.maintenance_id = ?`,
      [id]
    );

    res.json({
      success: true,
      message: "Maintenance status updated successfully.",
      data: updated[0]
    });
  } catch (error) {
    console.error("Update maintenance status error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update maintenance status."
    });
  }
});

module.exports = router;
