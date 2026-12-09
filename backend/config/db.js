
const mysql = require("mysql2/promise");
const fs = require("fs");
require("dotenv").config();

const isProductionDatabase = process.env.DB_SSL === "true";

let sslConfig = undefined;

if (isProductionDatabase) {
    let caCertificate;

    if (process.env.DB_SSL_CA) {
        // Render: read CA certificate from environment variable
        caCertificate = process.env.DB_SSL_CA;
    } else if (process.env.DB_SSL_CA_PATH) {
        // Local testing: read CA certificate from file
        caCertificate = fs.readFileSync(
            process.env.DB_SSL_CA_PATH,
            "utf8"
        );
    } else {
        throw new Error(
            "Database SSL is enabled, but no CA certificate was provided."
        );
    }

    sslConfig = {
        ca: caCertificate,
        rejectUnauthorized: true,
        minVersion: "TLSv1.2"
    };
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,

    ssl: sslConfig,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool;
