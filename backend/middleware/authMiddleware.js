
const jwt = require("jsonwebtoken");
const db = require("../config/db");

async function authenticateToken(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const token = authHeader.split(" ")[1];

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Authentication configuration error"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const [users] = await db.query(
            `SELECT user_id, full_name, email, role, status
             FROM users
             WHERE user_id = ?`,
            [decoded.user_id]
        );

        if (users.length === 0 || users[0].status !== "active") {
            return res.status(401).json({
                success: false,
                message: "User account is inactive or unavailable"
            });
        }

        req.user = users[0];
        next();

    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token"
            });
        }

        console.error("Authentication error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Authentication failed"
        });
    }
}

function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to perform this action"
            });
        }

        next();
    };
}


function authorizeOperationalAccess(moduleName) {
    return (req, res, next) => {
        const role = req.user?.role;
        const method = req.method.toUpperCase();
        const routePath = req.path;

        // Admin and Manager can perform all operational actions.
        if (role === "admin" || role === "manager") {
            return next();
        }

        // Staff can view operational records.
        if (role === "staff" && method === "GET") {
            return next();
        }

        // Staff can update delivery status only.
        if (
            role === "staff" &&
            moduleName === "deliveries" &&
            method === "PATCH" &&
            /^\/\d+\/status\/?$/.test(routePath)
        ) {
            return next();
        }

        // Staff can submit live tracking coordinates.
        if (
            role === "staff" &&
            moduleName === "tracking" &&
            method === "POST" &&
            routePath === "/"
        ) {
            return next();
        }

        return res.status(403).json({
            success: false,
            message: "You do not have permission to perform this action."
        });
    };
}

module.exports = {
    authenticateToken,
    authorizeRoles,
    authorizeOperationalAccess
};



