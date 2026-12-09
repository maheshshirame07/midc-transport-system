
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// Allowed delivery statuses
const DELIVERY_STATUSES = [
  "pending",
  "in_transit",
  "delivered",
  "failed"
];

// Validate positive integer IDs
const isValidId = (id) => {
  return Number.isInteger(Number(id)) && Number(id) > 0;
};

// Validate optional phone number
const isValidPhone = (phone) => {
  if (!phone) return true;
  return /^[0-9+\-\s()]{7,15}$/.test(phone);
};

// GET all deliveries
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        d.*,
        t.trip_status,
        v.registration_number,
        dr.driver_name,
        sl.location_name AS source_location,
        dl.location_name AS destination_location
      FROM deliveries d
      INNER JOIN trips t ON d.trip_id = t.trip_id
      INNER JOIN vehicles v ON t.vehicle_id = v.vehicle_id
      INNER JOIN drivers dr ON t.driver_id = dr.driver_id
      INNER JOIN locations sl ON t.source_location_id = sl.location_id
      INNER JOIN locations dl ON t.destination_location_id = dl.location_id
      ORDER BY d.delivery_id DESC
    `);

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get deliveries error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch deliveries."
    });
  }
});

// GET deliveries for a particular trip
router.get("/trip/:tripId", async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!isValidId(tripId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid trip ID."
      });
    }

    const [trip] = await db.query(
      "SELECT trip_id FROM trips WHERE trip_id = ?",
      [tripId]
    );

    if (trip.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    const [rows] = await db.query(
      `SELECT * FROM deliveries
       WHERE trip_id = ?
       ORDER BY delivery_id DESC`,
      [tripId]
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get trip deliveries error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch trip deliveries."
    });
  }
});

// GET one delivery by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID."
      });
    }

    const [rows] = await db.query(
      `SELECT
        d.*,
        t.trip_status,
        v.registration_number,
        dr.driver_name,
        sl.location_name AS source_location,
        dl.location_name AS destination_location
       FROM deliveries d
       INNER JOIN trips t ON d.trip_id = t.trip_id
       INNER JOIN vehicles v ON t.vehicle_id = v.vehicle_id
       INNER JOIN drivers dr ON t.driver_id = dr.driver_id
       INNER JOIN locations sl ON t.source_location_id = sl.location_id
       INNER JOIN locations dl ON t.destination_location_id = dl.location_id
       WHERE d.delivery_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found."
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error("Get delivery error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch delivery."
    });
  }
});

// CREATE a delivery
router.post("/", async (req, res) => {
  try {
    const {
      trip_id,
      goods_description,
      quantity,
      quantity_unit,
      receiver_name,
      receiver_phone
    } = req.body;

    if (
      !trip_id ||
      !isValidId(trip_id) ||
      !goods_description ||
      !goods_description.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid trip ID and goods description are required."
      });
    }

    if (
      quantity !== undefined &&
      quantity !== null &&
      (Number(quantity) <= 0 || !Number.isFinite(Number(quantity)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be greater than zero."
      });
    }

    if (!isValidPhone(receiver_phone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver phone number."
      });
    }

    const [trips] = await db.query(
      "SELECT trip_id, trip_status FROM trips WHERE trip_id = ?",
      [trip_id]
    );

    if (trips.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    if (!["scheduled", "in_progress"].includes(trips[0].trip_status)) {
      return res.status(400).json({
        success: false,
        message: "Deliveries can only be added to scheduled or in-progress trips."
      });
    }

    const [result] = await db.query(
      `INSERT INTO deliveries
       (trip_id, goods_description, quantity, quantity_unit,
        receiver_name, receiver_phone)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        trip_id,
        goods_description.trim(),
        quantity ?? null,
        quantity_unit || null,
        receiver_name?.trim() || null,
        receiver_phone?.trim() || null
      ]
    );

    const [newDelivery] = await db.query(
      "SELECT * FROM deliveries WHERE delivery_id = ?",
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: "Delivery created successfully.",
      data: newDelivery[0]
    });
  } catch (error) {
    console.error("Create delivery error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to create delivery."
    });
  }
});

// UPDATE delivery details
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      trip_id,
      goods_description,
      quantity,
      quantity_unit,
      receiver_name,
      receiver_phone
    } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID."
      });
    }

    if (
      !trip_id ||
      !isValidId(trip_id) ||
      !goods_description ||
      !goods_description.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid trip ID and goods description are required."
      });
    }

    if (
      quantity !== undefined &&
      quantity !== null &&
      (Number(quantity) <= 0 || !Number.isFinite(Number(quantity)))
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be greater than zero."
      });
    }

    if (!isValidPhone(receiver_phone)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver phone number."
      });
    }

    const [existing] = await db.query(
      "SELECT * FROM deliveries WHERE delivery_id = ?",
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found."
      });
    }

    if (existing[0].delivery_status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending deliveries can be edited."
      });
    }

    const [trips] = await db.query(
      "SELECT trip_id, trip_status FROM trips WHERE trip_id = ?",
      [trip_id]
    );

    if (trips.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    if (!["scheduled", "in_progress"].includes(trips[0].trip_status)) {
      return res.status(400).json({
        success: false,
        message: "Delivery cannot be assigned to a closed trip."
      });
    }

    await db.query(
      `UPDATE deliveries
       SET trip_id = ?,
           goods_description = ?,
           quantity = ?,
           quantity_unit = ?,
           receiver_name = ?,
           receiver_phone = ?
       WHERE delivery_id = ?`,
      [
        trip_id,
        goods_description.trim(),
        quantity ?? null,
        quantity_unit || null,
        receiver_name?.trim() || null,
        receiver_phone?.trim() || null,
        id
      ]
    );

    const [updated] = await db.query(
      "SELECT * FROM deliveries WHERE delivery_id = ?",
      [id]
    );

    res.json({
      success: true,
      message: "Delivery updated successfully.",
      data: updated[0]
    });
  } catch (error) {
    console.error("Update delivery error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update delivery."
    });
  }
});

// UPDATE delivery status
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { delivery_status } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID."
      });
    }

    if (!DELIVERY_STATUSES.includes(delivery_status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery status."
      });
    }

    const [rows] = await db.query(
      `SELECT d.delivery_status, t.trip_status
       FROM deliveries d
       INNER JOIN trips t ON d.trip_id = t.trip_id
       WHERE d.delivery_id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found."
      });
    }

    const currentStatus = rows[0].delivery_status;
    const tripStatus = rows[0].trip_status;

    const allowedTransitions = {
      pending: ["in_transit", "failed"],
      in_transit: ["delivered", "failed"],
      delivered: [],
      failed: []
    };

    if (!allowedTransitions[currentStatus].includes(delivery_status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change delivery status from ${currentStatus} to ${delivery_status}.`
      });
    }

    if (
      delivery_status === "in_transit" &&
      tripStatus !== "in_progress"
    ) {
      return res.status(400).json({
        success: false,
        message: "The trip must be in progress before the delivery can be marked in transit."
      });
    }

    if (delivery_status === "delivered") {
      await db.query(
        `UPDATE deliveries
         SET delivery_status = ?, delivery_time = NOW()
         WHERE delivery_id = ?`,
        [delivery_status, id]
      );
    } else {
      await db.query(
        `UPDATE deliveries
         SET delivery_status = ?
         WHERE delivery_id = ?`,
        [delivery_status, id]
      );
    }

    const [updated] = await db.query(
      "SELECT * FROM deliveries WHERE delivery_id = ?",
      [id]
    );

    res.json({
      success: true,
      message: "Delivery status updated successfully.",
      data: updated[0]
    });
  } catch (error) {
    console.error("Update delivery status error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update delivery status."
    });
  }
});

module.exports = router;
