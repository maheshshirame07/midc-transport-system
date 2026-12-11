
const express = require("express");
const router = express.Router();
const db = require("../config/db");

// GET /api/reports/summary
// Overall transport management statistics
router.get("/summary", async (req, res) => {
  try {
    const [
      vehicleResult,
      driverResult,
      tripResult,
      deliveryResult,
      maintenanceResult
    ] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) AS total,
          SUM(status = 'available') AS available,
          SUM(status = 'on_trip') AS on_trip,
          SUM(status = 'maintenance') AS maintenance,
          SUM(status = 'inactive') AS inactive
        FROM vehicles
      `),
      db.query(`
        SELECT
          COUNT(*) AS total,
          SUM(status = 'available') AS available,
          SUM(status = 'on_trip') AS on_trip,
          SUM(status = 'inactive') AS inactive
        FROM drivers
      `),
      db.query(`
        SELECT
          COUNT(*) AS total,
          SUM(trip_status = 'scheduled') AS scheduled,
          SUM(trip_status = 'in_progress') AS in_progress,
          SUM(trip_status = 'completed') AS completed,
          SUM(trip_status = 'cancelled') AS cancelled
        FROM trips
      `),
      db.query(`
        SELECT
          COUNT(*) AS total,
          SUM(delivery_status = 'pending') AS pending,
          SUM(delivery_status = 'in_transit') AS in_transit,
          SUM(delivery_status = 'delivered') AS delivered,
          SUM(delivery_status = 'failed') AS failed
        FROM deliveries
      `),
      db.query(`
        SELECT
          COUNT(*) AS total,
          COALESCE(SUM(cost), 0) AS total_cost,
          SUM(maintenance_status = 'scheduled') AS scheduled,
          SUM(maintenance_status = 'in_progress') AS in_progress,
          SUM(maintenance_status = 'completed') AS completed
        FROM maintenance
      `)
    ]);

    res.json({
      success: true,
      data: {
        vehicles: vehicleResult[0][0],
        drivers: driverResult[0][0],
        trips: tripResult[0][0],
        deliveries: deliveryResult[0][0],
        maintenance: maintenanceResult[0][0]
      }
    });
  } catch (error) {
    console.error("Report summary error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate summary report."
    });
  }
});


// GET /api/reports/trips?from=YYYY-MM-DD&to=YYYY-MM-DD&status=completed
router.get("/trips", async (req, res) => {
  try {
    const { from, to, status } = req.query;
    const conditions = [];
    const values = [];

    if (from) {
      conditions.push("t.start_date >= ?");
      values.push(`${from} 00:00:00`);
    }

    if (to) {
      conditions.push("t.start_date < DATE_ADD(?, INTERVAL 1 DAY)");
      values.push(to);
    }

    const allowedStatuses = [
      "scheduled",
      "in_progress",
      "completed",
      "cancelled"
    ];

    if (status && status !== "all") {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid trip status."
        });
      }

      conditions.push("t.trip_status = ?");
      values.push(status);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [rows] = await db.query(
      `
        SELECT
          t.trip_id,
          t.start_date,
          t.expected_end_date,
          t.actual_end_date,
          t.cargo_description,
          t.trip_status,
          v.registration_number,
          v.vehicle_type,
          d.driver_name,
          d.phone AS driver_phone,
          source.location_name AS source_location,
          destination.location_name AS destination_location
        FROM trips t
        INNER JOIN vehicles v ON t.vehicle_id = v.vehicle_id
        INNER JOIN drivers d ON t.driver_id = d.driver_id
        INNER JOIN locations source
          ON t.source_location_id = source.location_id
        INNER JOIN locations destination
          ON t.destination_location_id = destination.location_id
        ${whereClause}
        ORDER BY t.start_date DESC, t.trip_id DESC
      `,
      values
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Trip report error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate trip report."
    });
  }
});


// GET /api/reports/vehicles
// Vehicle-wise trip utilization
router.get("/vehicles", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        v.vehicle_id,
        v.registration_number,
        v.vehicle_type,
        v.status AS vehicle_status,
        COUNT(t.trip_id) AS total_trips,
        SUM(t.trip_status = 'completed') AS completed_trips,
        SUM(t.trip_status = 'in_progress') AS active_trips,
        SUM(t.trip_status = 'scheduled') AS scheduled_trips,
        SUM(t.trip_status = 'cancelled') AS cancelled_trips
      FROM vehicles v
      LEFT JOIN trips t ON v.vehicle_id = t.vehicle_id
      GROUP BY
        v.vehicle_id,
        v.registration_number,
        v.vehicle_type,
        v.status
      ORDER BY total_trips DESC, v.registration_number ASC
    `);

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Vehicle report error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate vehicle report."
    });
  }
});


// GET /api/reports/deliveries
// Delivery performance report
router.get("/deliveries", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        dl.delivery_id,
        dl.trip_id,
        dl.goods_description,
        dl.quantity,
        dl.quantity_unit,
        dl.receiver_name,
        dl.receiver_phone,
        dl.delivery_status,
        dl.delivery_time,
        v.registration_number,
        d.driver_name,
        source.location_name AS source_location,
        destination.location_name AS destination_location
      FROM deliveries dl
      INNER JOIN trips t ON dl.trip_id = t.trip_id
      INNER JOIN vehicles v ON t.vehicle_id = v.vehicle_id
      INNER JOIN drivers d ON t.driver_id = d.driver_id
      INNER JOIN locations source
        ON t.source_location_id = source.location_id
      INNER JOIN locations destination
        ON t.destination_location_id = destination.location_id
      ORDER BY dl.delivery_id DESC
    `);

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Delivery report error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate delivery report."
    });
  }
});


// GET /api/reports/maintenance
// Maintenance expenses and service history
router.get("/maintenance", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        m.maintenance_id,
        m.vehicle_id,
        m.service_date,
        m.description,
        m.cost,
        m.maintenance_status,
        v.registration_number,
        v.vehicle_type
      FROM maintenance m
      INNER JOIN vehicles v ON m.vehicle_id = v.vehicle_id
      ORDER BY m.service_date DESC, m.maintenance_id DESC
    `);

    const [totals] = await db.query(`
      SELECT
        COUNT(*) AS total_records,
        COALESCE(SUM(cost), 0) AS total_cost,
        COALESCE(AVG(cost), 0) AS average_cost
      FROM maintenance
    `);

    res.json({
      success: true,
      summary: totals[0],
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Maintenance report error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate maintenance report."
    });
  }
});


// GET /api/reports/monthly-trips
// Monthly trip trend
router.get("/monthly-trips", async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        DATE_FORMAT(start_date, '%Y-%m') AS month,
        COUNT(*) AS total_trips,
        SUM(trip_status = 'completed') AS completed_trips,
        SUM(trip_status = 'cancelled') AS cancelled_trips
      FROM trips
      WHERE start_date IS NOT NULL
      GROUP BY DATE_FORMAT(start_date, '%Y-%m')
      ORDER BY month ASC
    `);

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error("Monthly trip report error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to generate monthly trip report."
    });
  }
});

module.exports = router;
