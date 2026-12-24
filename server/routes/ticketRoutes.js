const express = require("express");
const router = express.Router();

const { protect, adminOnly } = require("../middleware/authMiddleware");
const {
  createTicket,
  getTickets,
  updateTicket
} = require("../controllers/ticketController");

router.post("/", protect, createTicket);
router.get("/", protect, getTickets);
router.patch("/:id", protect, adminOnly, updateTicket);

module.exports = router;
