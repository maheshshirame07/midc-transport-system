
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./config/db");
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


const app = express();

app.use(cors());
app.use(express.json());

// Home route
app.get("/", (req, res) => {
    res.send("MIDC TMS Backend is running!");
});

// Database connection test
app.get("/api/db-test", async (req, res) => {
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
});

// Vehicle management routes
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/drivers", driverRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/trips", tripRoutes);
app.use("/api/trips", tripStopRoutes);
app.use("/api/deliveries", deliveryRoutes);
app.use("/api/maintenance", maintenanceRoutes);
app.use("/api/tracking", trackingRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/auth", authRoutes);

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
