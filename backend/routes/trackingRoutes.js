
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

const isValidCoordinate = (value, min, max) => {
  if (value === undefined || value === null || value === "") {
    return false;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= min && number <= max;
};

// GET latest location for every trip
router.get("/latest", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        t.trip_id,
        t.trip_status,
        t.start_date,
        t.expected_end_date,
        v.vehicle_id,
        v.registration_number,
        v.vehicle_type,
        dr.driver_id,
        dr.driver_name,
        dr.phone,
        sl.location_name AS source_location,
        dl.location_name AS destination_location,
        tr.tracking_id,
        tr.latitude,
        tr.longitude,
        tr.recorded_at
      FROM trips t
      INNER JOIN vehicles v ON t.vehicle_id = v.vehicle_id
      INNER JOIN drivers dr ON t.driver_id = dr.driver_id
      INNER JOIN locations sl ON t.source_location_id = sl.location_id
      INNER JOIN locations dl ON t.destination_location_id = dl.location_id
      LEFT JOIN (
        SELECT
          tracking_id,
          trip_id,
          latitude,
          longitude,
          recorded_at
        FROM (
          SELECT
            tracking_id,
            trip_id,
            latitude,
            longitude,
            recorded_at,
            ROW_NUMBER() OVER (
              PARTITION BY trip_id
              ORDER BY recorded_at DESC, tracking_id DESC
            ) AS row_num
          FROM tracking
        ) ranked_tracking
        WHERE row_num = 1
      ) tr ON tr.trip_id = t.trip_id
      WHERE t.trip_status IN ('scheduled', 'in_progress')
      ORDER BY t.trip_id DESC
    `);

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get latest tracking error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch latest tracking locations."
    });
  }
});

// GET tracking history for a trip
router.get("/trip/:tripId", async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!isValidId(tripId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid trip ID."
      });
    }

    const [trips] = await db.query(
      "SELECT trip_id FROM trips WHERE trip_id = ?",
      [tripId]
    );

    if (trips.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    const [rows] = await db.query(
      `SELECT
        tracking_id,
        trip_id,
        latitude,
        longitude,
        recorded_at
       FROM tracking
       WHERE trip_id = ?
       ORDER BY recorded_at DESC, tracking_id DESC`,
      [tripId]
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get tracking history error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch tracking history."
    });
  }
});

// GET one latest tracking record by trip ID
router.get("/trip/:tripId/latest", async (req, res) => {
  try {
    const { tripId } = req.params;

    if (!isValidId(tripId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid trip ID."
      });
    }

    const [rows] = await db.query(
      `SELECT *
       FROM tracking
       WHERE trip_id = ?
       ORDER BY recorded_at DESC, tracking_id DESC
       LIMIT 1`,
      [tripId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No tracking location found for this trip."
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error("Get latest trip location error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch latest trip location."
    });
  }
});

// ADD a new GPS location
router.post("/", async (req, res) => {
  try {
    const { trip_id, latitude, longitude } = req.body;

    if (!trip_id || !isValidId(trip_id)) {
      return res.status(400).json({
        success: false,
        message: "A valid trip ID is required."
      });
    }

    if (!isValidCoordinate(latitude, -90, 90)) {
      return res.status(400).json({
        success: false,
        message: "Latitude must be between -90 and 90."
      });
    }

    if (!isValidCoordinate(longitude, -180, 180)) {
      return res.status(400).json({
        success: false,
        message: "Longitude must be between -180 and 180."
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

    if (trips[0].trip_status !== "in_progress") {
      return res.status(400).json({
        success: false,
        message: "Location can only be recorded for an in-progress trip."
      });
    }

    const [result] = await db.query(
      `INSERT INTO tracking (trip_id, latitude, longitude)
       VALUES (?, ?, ?)`,
      [trip_id, Number(latitude), Number(longitude)]
    );

    const [created] = await db.query(
      "SELECT * FROM tracking WHERE tracking_id = ?",
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: "Tracking location recorded successfully.",
      data: created[0]
    });
  } catch (error) {
    console.error("Create tracking location error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to record tracking location."
    });
  }
});

module.exports = router;
