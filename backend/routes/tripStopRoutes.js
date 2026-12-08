
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const validId = (value) =>
  Number.isInteger(Number(value)) && Number(value) > 0;

const STOP_TYPES = ["pickup", "dropoff", "waypoint"];

const validDate = (value) => {
  if (value === null || value === undefined || value === "") return true;
  return !Number.isNaN(new Date(value).getTime());
};

// GET all stops for a trip
router.get("/:tripId/stops", async (req, res) => {
  const { tripId } = req.params;

  if (!validId(tripId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid trip ID."
    });
  }

  try {
    const [trips] = await db.query(
      "SELECT trip_id FROM trips WHERE trip_id = ?",
      [tripId]
    );

    if (!trips.length) {
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    const [rows] = await db.query(
      `SELECT
        ts.*,
        l.location_name,
        l.location_type,
        l.city,
        l.state
       FROM trip_stops ts
       JOIN locations l ON ts.location_id = l.location_id
       WHERE ts.trip_id = ?
       ORDER BY ts.stop_sequence ASC`,
      [tripId]
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get trip stops error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch trip stops."
    });
  }
});

// ADD a stop to a trip
router.post("/:tripId/stops", async (req, res) => {
  const { tripId } = req.params;
  const {
    location_id,
    stop_sequence,
    stop_type,
    arrival_time,
    departure_time
  } = req.body;

  if (
    !validId(tripId) ||
    !validId(location_id) ||
    !Number.isInteger(Number(stop_sequence)) ||
    Number(stop_sequence) < 1
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid trip, location and positive stop sequence."
    });
  }

  if (stop_type && !STOP_TYPES.includes(stop_type)) {
    return res.status(400).json({
      success: false,
      message: "Invalid stop type."
    });
  }

  if (!validDate(arrival_time) || !validDate(departure_time)) {
    return res.status(400).json({
      success: false,
      message: "Enter valid arrival and departure dates."
    });
  }

  if (
    arrival_time &&
    departure_time &&
    new Date(departure_time) < new Date(arrival_time)
  ) {
    return res.status(400).json({
      success: false,
      message: "Departure time cannot be before arrival time."
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [trips] = await connection.query(
      "SELECT trip_status FROM trips WHERE trip_id = ? FOR UPDATE",
      [tripId]
    );

    if (!trips.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    if (!["scheduled", "in_progress"].includes(trips[0].trip_status)) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Stops can only be added to scheduled or in-progress trips."
      });
    }

    const [locations] = await connection.query(
      "SELECT location_id FROM locations WHERE location_id = ?",
      [location_id]
    );

    if (!locations.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Location not found."
      });
    }

    const [existing] = await connection.query(
      "SELECT stop_id FROM trip_stops WHERE trip_id = ? AND stop_sequence = ?",
      [tripId, stop_sequence]
    );

    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "This stop sequence is already used. Choose another number."
      });
    }

    const [result] = await connection.query(
      `INSERT INTO trip_stops
       (trip_id, location_id, stop_sequence, stop_type, arrival_time, departure_time)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        tripId,
        location_id,
        stop_sequence,
        stop_type || "waypoint",
        arrival_time || null,
        departure_time || null
      ]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Trip stop added successfully.",
      stop_id: result.insertId
    });
  } catch (error) {
    if (connection) await connection.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This stop sequence is already used."
      });
    }

    console.error("Add trip stop error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to add trip stop."
    });
  } finally {
    if (connection) connection.release();
  }
});

// UPDATE a stop
router.put("/:tripId/stops/:stopId", async (req, res) => {
  const { tripId, stopId } = req.params;
  const {
    location_id,
    stop_sequence,
    stop_type,
    arrival_time,
    departure_time
  } = req.body;

  if (
    !validId(tripId) ||
    !validId(stopId) ||
    !validId(location_id) ||
    !Number.isInteger(Number(stop_sequence)) ||
    Number(stop_sequence) < 1
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter valid trip, stop, location and sequence values."
    });
  }

  if (stop_type && !STOP_TYPES.includes(stop_type)) {
    return res.status(400).json({
      success: false,
      message: "Invalid stop type."
    });
  }

  if (!validDate(arrival_time) || !validDate(departure_time)) {
    return res.status(400).json({
      success: false,
      message: "Enter valid arrival and departure dates."
    });
  }

  if (
    arrival_time &&
    departure_time &&
    new Date(departure_time) < new Date(arrival_time)
  ) {
    return res.status(400).json({
      success: false,
      message: "Departure time cannot be before arrival time."
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [trips] = await connection.query(
      "SELECT trip_status FROM trips WHERE trip_id = ? FOR UPDATE",
      [tripId]
    );

    if (!trips.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    if (!["scheduled", "in_progress"].includes(trips[0].trip_status)) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Stops cannot be edited for a closed trip."
      });
    }

    const [stops] = await connection.query(
      "SELECT stop_id FROM trip_stops WHERE stop_id = ? AND trip_id = ?",
      [stopId, tripId]
    );

    if (!stops.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip stop not found."
      });
    }

    const [locations] = await connection.query(
      "SELECT location_id FROM locations WHERE location_id = ?",
      [location_id]
    );

    if (!locations.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Location not found."
      });
    }

    const [duplicate] = await connection.query(
      `SELECT stop_id FROM trip_stops
       WHERE trip_id = ? AND stop_sequence = ? AND stop_id <> ?`,
      [tripId, stop_sequence, stopId]
    );

    if (duplicate.length) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "This stop sequence is already used."
      });
    }

    await connection.query(
      `UPDATE trip_stops SET
        location_id = ?,
        stop_sequence = ?,
        stop_type = ?,
        arrival_time = ?,
        departure_time = ?
       WHERE stop_id = ? AND trip_id = ?`,
      [
        location_id,
        stop_sequence,
        stop_type || "waypoint",
        arrival_time || null,
        departure_time || null,
        stopId,
        tripId
      ]
    );

    await connection.commit();

    res.json({
      success: true,
      message: "Trip stop updated successfully."
    });
  } catch (error) {
    if (connection) await connection.rollback();

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This stop sequence is already used."
      });
    }

    console.error("Update trip stop error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update trip stop."
    });
  } finally {
    if (connection) connection.release();
  }
});

// DELETE a stop
router.delete("/:tripId/stops/:stopId", async (req, res) => {
  const { tripId, stopId } = req.params;

  if (!validId(tripId) || !validId(stopId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid trip or stop ID."
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [trips] = await connection.query(
      "SELECT trip_status FROM trips WHERE trip_id = ? FOR UPDATE",
      [tripId]
    );

    if (!trips.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    if (!["scheduled", "in_progress"].includes(trips[0].trip_status)) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Stops cannot be deleted from a closed trip."
      });
    }

    const [result] = await connection.query(
      "DELETE FROM trip_stops WHERE stop_id = ? AND trip_id = ?",
      [stopId, tripId]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip stop not found."
      });
    }

    await connection.commit();

    res.json({
      success: true,
      message: "Trip stop deleted successfully."
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Delete trip stop error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to delete trip stop."
    });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
