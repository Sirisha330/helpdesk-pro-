const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const authRoutes = require("./routes/authRoutes");
const ticketRoutes = require("./routes/ticketRoutes");

const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || origin === frontendOrigin);
  }
}));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);

app.get("/", (req, res) => {
  res.send("HelpDesk Pro Backend is running!");
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "HelpDesk Pro API is working"
  });
});

app.get("/api/ready", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    success: connected,
    database: connected ? "connected" : "disconnected"
  });
});

module.exports = app;
