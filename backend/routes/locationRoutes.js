
const express = require("express");
const router = express.Router();
const db = require("../config/db");

const LOCATION_TYPES = [
  "MIDC_AREA",
  "FACTORY",
  "WAREHOUSE",
  "CITY",
  "OTHER"
];

function validateLocation(data) {
  const {
    location_name,
    location_type,
    latitude,
    longitude
  } = data;

  if (
    !location_name ||
    typeof location_name !== "string" ||
    !location_name.trim()
  ) {
    return "Location name is required.";
  }

  if (location_name.trim().length > 150) {
    return "Location name cannot exceed 150 characters.";
  }

  if (
    location_type &&
    !LOCATION_TYPES.includes(location_type)
  ) {
    return "Invalid location type.";
  }

  if (latitude !== undefined && latitude !== null && latitude !== "") {
    if (
      !Number.isFinite(Number(latitude)) ||
      Number(latitude) < -90 ||
      Number(latitude) > 90
    ) {
      return "Latitude must be between -90 and 90.";
    }
  }

  if (longitude !== undefined && longitude !== null && longitude !== "") {
    if (
      !Number.isFinite(Number(longitude)) ||
      Number(longitude) < -180 ||
      Number(longitude) > 180
    ) {
      return "Longitude must be between -180 and 180.";
    }
  }

  return null;
}

function nullableNumber(value) {
  return value === "" || value === undefined || value === null
    ? null
    : Number(value);
}

// GET: All locations
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM locations ORDER BY location_id DESC"
    );

    res.json({
      success: true,
      count: rows.length,
      data: rows
    });
  } catch (error) {
    console.error("Get locations error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch locations."
    });
  }
});

// GET: Location by ID
router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid location ID."
      });
    }

    const [rows] = await db.query(
      "SELECT * FROM locations WHERE location_id = ?",
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Location not found."
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error("Get location error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch location."
    });
  }
});

// POST: Add location
router.post("/", async (req, res) => {
  try {
    const validationError = validateLocation(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const {
      location_name,
      location_type,
      address,
      city,
      state,
      country,
      latitude,
      longitude
    } = req.body;

    const [result] = await db.query(
      `INSERT INTO locations
       (location_name, location_type, address, city, state,
        country, latitude, longitude)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        location_name.trim(),
        location_type || "OTHER",
        address || null,
        city || null,
        state || null,
        country || "India",
        nullableNumber(latitude),
        nullableNumber(longitude)
      ]
    );

    const [rows] = await db.query(
      "SELECT * FROM locations WHERE location_id = ?",
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      message: "Location added successfully.",
      data: rows[0]
    });
  } catch (error) {
    console.error("Add location error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to add location."
    });
  }
});

// PUT: Update location
router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid location ID."
      });
    }

    const validationError = validateLocation(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    const [existing] = await db.query(
      "SELECT location_id FROM locations WHERE location_id = ?",
      [id]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Location not found."
      });
    }

    const {
      location_name,
      location_type,
      address,
      city,
      state,
      country,
      latitude,
      longitude
    } = req.body;

    await db.query(
      `UPDATE locations
       SET location_name = ?,
           location_type = ?,
           address = ?,
           city = ?,
           state = ?,
           country = ?,
           latitude = ?,
           longitude = ?
       WHERE location_id = ?`,
      [
        location_name.trim(),
        location_type || "OTHER",
        address || null,
        city || null,
        state || null,
        country || "India",
        nullableNumber(latitude),
        nullableNumber(longitude),
        id
      ]
    );

    const [rows] = await db.query(
      "SELECT * FROM locations WHERE location_id = ?",
      [id]
    );

    res.json({
      success: true,
      message: "Location updated successfully.",
      data: rows[0]
    });
  } catch (error) {
    console.error("Update location error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to update location."
    });
  }
});

module.exports = router;
