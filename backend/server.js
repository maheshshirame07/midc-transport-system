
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

// ========================================
// CORS CONFIGURATION
// ========================================

const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://midc-transport-system.vercel.app",
    process.env.FRONTEND_URL
]
    .filter(Boolean)
    .map(origin => origin.trim().replace(/\/+$/, ""));

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) {
            return callback(null, true);
        }

        const normalizedOrigin = origin.trim().replace(/\/+$/, "");

        if (allowedOrigins.includes(normalizedOrigin)) {
            return callback(null, true);
        }

        console.error("Blocked CORS origin:", origin);

        return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204
}));

app.use(express.json());

// ========================================
// PUBLIC ROUTES
// ========================================

app.get("/", (req, res) => {
    res.send("MIDC TMS Backend is running!");
});

// ========================================
// AUTHENTICATION ROUTES
// ========================================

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

app.use(
    "/api/vehicles",
    authenticateToken,
    authorizeOperationalAccess("vehicles"),
    vehicleRoutes
);

app.use(
    "/api/drivers",
    authenticateToken,
    authorizeOperationalAccess("drivers"),
    driverRoutes
);

app.use(
    "/api/locations",
    authenticateToken,
    authorizeOperationalAccess("locations"),
    locationRoutes
);

app.use(
    "/api/trips",
    authenticateToken,
    authorizeOperationalAccess("trips"),
    tripRoutes
);

app.use(
    "/api/trips",
    authenticateToken,
    authorizeOperationalAccess("trips"),
    tripStopRoutes
);

app.use(
    "/api/deliveries",
    authenticateToken,
    authorizeOperationalAccess("deliveries"),
    deliveryRoutes
);

app.use(
    "/api/maintenance",
    authenticateToken,
    authorizeOperationalAccess("maintenance"),
    maintenanceRoutes
);

app.use(
    "/api/tracking",
    authenticateToken,
    authorizeOperationalAccess("tracking"),
    trackingRoutes
);

app.use(
    "/api/reports",
    authenticateToken,
    authorizeOperationalAccess("reports"),
    reportRoutes
);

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
