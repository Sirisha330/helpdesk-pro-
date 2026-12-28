const express = require("express");
const router = express.Router();

const { protect, adminOnly } = require("../middleware/authMiddleware");
const {
  validateTicketCreation,
  validateTicketPagination,
  validateTicketUpdate
} = require("../middleware/validationMiddleware");
const {
  createTicket,
  getTickets,
  updateTicket
} = require("../controllers/ticketController");

router.post("/", protect, validateTicketCreation, createTicket);
router.get("/", protect, validateTicketPagination, getTickets);
router.patch("/:id", protect, adminOnly, validateTicketUpdate, updateTicket);

module.exports = router;
