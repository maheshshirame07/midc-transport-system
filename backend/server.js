
const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Database connection
const db = require("./config/db");

// Authentication middleware
const {
    authenticateToken,
    authorizeRoles,
    authorizeOperationalAccess
} = require("./middleware/authMiddleware");


// Route imports
const vehicleRoutes = require("./routes/vehicleRoutes");
const driverRoutes = require("./routes/driverRoutes");
const locationRoutes = require("./routes/locationRoutes");
const tripRoutes = require("./routes/tripRoutes");
const tripStopRoutes = require("./routes/tripStopRoutes");
const deliveryRoutes = require("./routes/deliveryRoutes");
const maintenanceRoutes = require("./routes/maintenanceRoutes");
const trackingRoutes = require("./routes/trackingRoutes");
const reportRoutes = require("./routes/reportRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");

// Initialize Express
const app = express();

// Global middleware
app.use(cors());
app.use(express.json());

// ========================================
// PUBLIC ROUTES
// ========================================

// Home route
app.get("/", (req, res) => {
    res.send("MIDC TMS Backend is running!");
});

// ========================================
// AUTHENTICATION ROUTES
// ========================================

// Login and current-user verification
// Login is public; /me verifies the supplied JWT internally.
app.use("/api/auth", authRoutes);

// ========================================
// PROTECTED DATABASE TEST ROUTE
// ========================================

app.get(
    "/api/db-test",
    authenticateToken,
    async (req, res) => {
        try {
            const [rows] = await db.query(
                "SELECT DATABASE() AS database_name"
            );

            res.json({
                success: true,
                message: "MySQL connected successfully!",
                database: rows[0].database_name
            });

        } catch (error) {
            console.error("Database error:", error.message);

            res.status(500).json({
                success: false,
                message: "Database connection failed"
            });
        }
    }
);

// ========================================
// PROTECTED TRANSPORT MANAGEMENT ROUTES
// ========================================

// Vehicle management
app.use(
    "/api/vehicles",
    authenticateToken,
    authorizeOperationalAccess("vehicles"),
    vehicleRoutes
);

// Driver management
app.use(
    "/api/drivers",
    authenticateToken,
    authorizeOperationalAccess("drivers"),
    driverRoutes
);

// Location management
app.use(
    "/api/locations",
    authenticateToken,
    authorizeOperationalAccess("locations"),
    locationRoutes
);

// Trip management
app.use(
    "/api/trips",
    authenticateToken,
    authorizeOperationalAccess("trips"),
    tripRoutes
);

// Trip stops management
app.use(
    "/api/trips",
    authenticateToken,
    authorizeOperationalAccess("trips"),
    tripStopRoutes
);

// Delivery management
app.use(
    "/api/deliveries",
    authenticateToken,
    authorizeOperationalAccess("deliveries"),
    deliveryRoutes
);

// Vehicle maintenance
app.use(
    "/api/maintenance",
    authenticateToken,
    authorizeOperationalAccess("maintenance"),
    maintenanceRoutes
);

// Live tracking
app.use(
    "/api/tracking",
    authenticateToken,
    authorizeOperationalAccess("tracking"),
    trackingRoutes
);

// Reports
app.use(
    "/api/reports",
    authenticateToken,
    authorizeOperationalAccess("reports"),
    reportRoutes
);

// Admin-only user management
app.use(
    "/api/users",
    authenticateToken,
    authorizeRoles("admin"),
    userRoutes
);

// ========================================
// SERVER STARTUP
// ========================================

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        const connection = await db.getConnection();

        console.log("MySQL connected successfully!");

        connection.release();

        app.listen(PORT, () => {
            console.log(
                `MIDC TMS Backend running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error(
            "MySQL connection failed:",
            error.message
        );

        process.exit(1);
    }
}

startServer();
