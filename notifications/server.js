require("dotenv").config();

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const PORT = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5500";

const app = express();
const httpServer = http.createServer(app);

app.use(cors({ origin: "*" }));
app.use(express.json());

// ── Socket.IO ─────────────────────────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

const STATUS_COLORS = {
  draft: "#6c757d",
  pending: "#ffc107",
  approved: "#198754",
  rejected: "#dc3545",
  completed: "#0d6efd",
};

io.on("connection", (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);

  socket.on("disconnect", () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

// ── REST endpoint called by FastAPI ──────────────────────────────────────────
app.post("/notify/po-status", (req, res) => {
  const { po_id, reference_no, status } = req.body;

  if (!po_id || !reference_no || !status) {
    return res.status(400).json({ error: "po_id, reference_no and status are required." });
  }

  const payload = {
    po_id,
    reference_no,
    status,
    color: STATUS_COLORS[status] || "#6c757d",
    message: `Purchase Order ${reference_no} status changed to "${status.toUpperCase()}"`,
    timestamp: new Date().toISOString(),
  };

  // Broadcast to all connected frontend clients
  io.emit("po:status_changed", payload);
  console.log(`[Notify] Emitted po:status_changed for ${reference_no} → ${status}`);

  res.json({ ok: true, emitted: payload });
});

app.get("/health", (_req, res) => res.json({ status: "ok" }));

httpServer.listen(PORT, () => {
  console.log(`[Notifications] Server running on http://localhost:${PORT}`);
});
