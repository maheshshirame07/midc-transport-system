
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const TRIP_STATUSES = [
  "scheduled",
  "in_progress",
  "completed",
  "cancelled"
];

const validId = (value) =>
  Number.isInteger(Number(value)) && Number(value) > 0;

const validateTrip = (body) => {
  const {
    vehicle_id,
    driver_id,
    source_location_id,
    destination_location_id,
    start_date,
    expected_end_date
  } = body;

  if (
    !validId(vehicle_id) ||
    !validId(driver_id) ||
    !validId(source_location_id) ||
    !validId(destination_location_id)
  ) {
    return "Select a valid vehicle, driver, source and destination.";
  }

  if (Number(source_location_id) === Number(destination_location_id)) {
    return "Source and destination must be different.";
  }

  if (start_date && expected_end_date) {
    if (new Date(expected_end_date) <= new Date(start_date)) {
      return "Expected end date must be after the start date.";
    }
  }

  return null;
};

// GET all trips
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        t.*,
        v.registration_number,
        v.vehicle_type,
        d.driver_name,
        d.phone AS driver_phone,
        sl.location_name AS source_name,
        dl.location_name AS destination_name
      FROM trips t
      JOIN vehicles v ON t.vehicle_id = v.vehicle_id
      JOIN drivers d ON t.driver_id = d.driver_id
      JOIN locations sl ON t.source_location_id = sl.location_id
      JOIN locations dl ON t.destination_location_id = dl.location_id
      ORDER BY t.trip_id DESC
    `);

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get trips error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch trips."
    });
  }
});

// GET one trip
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid trip ID."
      });
    }

    const [rows] = await db.query(`
      SELECT
        t.*,
        v.registration_number,
        d.driver_name,
        sl.location_name AS source_name,
        dl.location_name AS destination_name
      FROM trips t
      JOIN vehicles v ON t.vehicle_id = v.vehicle_id
      JOIN drivers d ON t.driver_id = d.driver_id
      JOIN locations sl ON t.source_location_id = sl.location_id
      JOIN locations dl ON t.destination_location_id = dl.location_id
      WHERE t.trip_id = ?
    `, [id]);

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    res.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error("Get trip error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch trip."
    });
  }
});

// CREATE trip
router.post("/", async (req, res) => {
  const validationError = validateTrip(req.body);

  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError
    });
  }

  const {
    vehicle_id,
    driver_id,
    source_location_id,
    destination_location_id,
    start_date,
    expected_end_date,
    cargo_description
  } = req.body;

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Lock and check selected vehicle and driver
    const [vehicles] = await connection.query(
      "SELECT status FROM vehicles WHERE vehicle_id = ? FOR UPDATE",
      [vehicle_id]
    );

    const [drivers] = await connection.query(
      "SELECT status FROM drivers WHERE driver_id = ? FOR UPDATE",
      [driver_id]
    );

    if (!vehicles.length || !drivers.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Selected vehicle or driver does not exist."
      });
    }

    if (vehicles[0].status !== "available") {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Selected vehicle is not available."
      });
    }

    if (drivers[0].status !== "available") {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Selected driver is not available."
      });
    }

    // Verify locations
    const [locations] = await connection.query(
      "SELECT location_id FROM locations WHERE location_id IN (?, ?)",
      [source_location_id, destination_location_id]
    );

    if (locations.length !== 2) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Source or destination location does not exist."
      });
    }

    const [result] = await connection.query(
      `INSERT INTO trips
       (vehicle_id, driver_id, source_location_id,
        destination_location_id, start_date, expected_end_date,
        cargo_description, trip_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
      [
        vehicle_id,
        driver_id,
        source_location_id,
        destination_location_id,
        start_date || null,
        expected_end_date || null,
        cargo_description || null
      ]
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Trip created successfully.",
      trip_id: result.insertId
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Create trip error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to create trip."
    });
  } finally {
    if (connection) connection.release();
  }
});

// UPDATE trip details (only scheduled trips)
router.put("/:id", async (req, res) => {
  const { id } = req.params;

  if (!validId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid trip ID."
    });
  }

  const validationError = validateTrip(req.body);

  if (validationError) {
    return res.status(400).json({
      success: false,
      message: validationError
    });
  }

  const {
    vehicle_id,
    driver_id,
    source_location_id,
    destination_location_id,
    start_date,
    expected_end_date,
    cargo_description
  } = req.body;

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [trips] = await connection.query(
      "SELECT * FROM trips WHERE trip_id = ? FOR UPDATE",
      [id]
    );

    if (!trips.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    if (trips[0].trip_status !== "scheduled") {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Only scheduled trips can be edited."
      });
    }

    const [vehicles] = await connection.query(
      "SELECT status FROM vehicles WHERE vehicle_id = ? FOR UPDATE",
      [vehicle_id]
    );

    const [drivers] = await connection.query(
      "SELECT status FROM drivers WHERE driver_id = ? FOR UPDATE",
      [driver_id]
    );

    if (!vehicles.length || !drivers.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Selected vehicle or driver does not exist."
      });
    }

    // Existing assignment may already be scheduled; its own trip
    // does not change the vehicle/driver availability status.
    const oldTrip = trips[0];

    if (
      Number(vehicle_id) !== oldTrip.vehicle_id &&
      vehicles[0].status !== "available"
    ) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "New vehicle is not available."
      });
    }

    if (
      Number(driver_id) !== oldTrip.driver_id &&
      drivers[0].status !== "available"
    ) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "New driver is not available."
      });
    }

    const [locations] = await connection.query(
      "SELECT location_id FROM locations WHERE location_id IN (?, ?)",
      [source_location_id, destination_location_id]
    );

    if (locations.length !== 2) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Source or destination location does not exist."
      });
    }

    await connection.query(
      `UPDATE trips SET
        vehicle_id = ?,
        driver_id = ?,
        source_location_id = ?,
        destination_location_id = ?,
        start_date = ?,
        expected_end_date = ?,
        cargo_description = ?
       WHERE trip_id = ?`,
      [
        vehicle_id,
        driver_id,
        source_location_id,
        destination_location_id,
        start_date || null,
        expected_end_date || null,
        cargo_description || null,
        id
      ]
    );

    await connection.commit();

    res.json({
      success: true,
      message: "Trip updated successfully."
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Update trip error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update trip."
    });
  } finally {
    if (connection) connection.release();
  }
});

// UPDATE trip status
router.patch("/:id/status", async (req, res) => {
  const { id } = req.params;
  const { trip_status } = req.body;

  if (!validId(id) || !TRIP_STATUSES.includes(trip_status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid trip ID or trip status."
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [trips] = await connection.query(
      "SELECT * FROM trips WHERE trip_id = ? FOR UPDATE",
      [id]
    );

    if (!trips.length) {
      await connection.rollback();
      return res.status(404).json({
        success: false,
        message: "Trip not found."
      });
    }

    const trip = trips[0];

    if (trip.trip_status === "completed" || trip.trip_status === "cancelled") {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Completed or cancelled trips cannot be changed."
      });
    }

    if (
      trip_status === "in_progress" &&
      trip.trip_status !== "scheduled"
    ) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Only scheduled trips can be started."
      });
    }

    if (
      trip_status === "completed" &&
      trip.trip_status !== "in_progress"
    ) {
      await connection.rollback();
      return res.status(409).json({
        success: false,
        message: "Only in-progress trips can be completed."
      });
    }

    if (trip_status === "in_progress") {
      const [vehicles] = await connection.query(
        "SELECT status FROM vehicles WHERE vehicle_id = ? FOR UPDATE",
        [trip.vehicle_id]
      );

      const [drivers] = await connection.query(
        "SELECT status FROM drivers WHERE driver_id = ? FOR UPDATE",
        [trip.driver_id]
      );

      if (
        !vehicles.length ||
        !drivers.length ||
        vehicles[0].status !== "available" ||
        drivers[0].status !== "available"
      ) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: "Vehicle or driver is no longer available."
        });
      }

      await connection.query(
        "UPDATE vehicles SET status = 'on_trip' WHERE vehicle_id = ?",
        [trip.vehicle_id]
      );

      await connection.query(
        "UPDATE drivers SET status = 'on_trip' WHERE driver_id = ?",
        [trip.driver_id]
      );
    }

    if (trip_status === "completed" || trip_status === "cancelled") {
      if (trip.trip_status === "in_progress") {
        await connection.query(
          "UPDATE vehicles SET status = 'available' WHERE vehicle_id = ? AND status = 'on_trip'",
          [trip.vehicle_id]
        );

        await connection.query(
          "UPDATE drivers SET status = 'available' WHERE driver_id = ? AND status = 'on_trip'",
          [trip.driver_id]
        );
      }
    }

    await connection.query(
      `UPDATE trips SET
        trip_status = ?,
        actual_end_date = CASE
          WHEN ? IN ('completed', 'cancelled') THEN NOW()
          ELSE actual_end_date
        END
       WHERE trip_id = ?`,
      [trip_status, trip_status, id]
    );

    await connection.commit();

    res.json({
      success: true,
      message: `Trip marked as ${trip_status}.`
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Update trip status error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update trip status."
    });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
