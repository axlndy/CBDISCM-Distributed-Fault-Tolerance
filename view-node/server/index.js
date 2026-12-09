// VIEW NODE: serves the React app AND acts as the gateway.
// Browser --(fetch/JSON)--> this server --(gRPC)--> service nodes
require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const courseRoutes = require("./routes/courseRoutes");
const authRoutes = require("./routes/authRoutes");
const enrollmentRoutes = require("./routes/enrollmentRoutes");
const gradeRoutes = require("./routes/gradeRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const healthRoutes = require("./routes/healthRoutes");

const app = express();
app.use(express.json());

// ---------- API (forwarded to service nodes over gRPC) ----------
app.use("/api/courses", courseRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/enrollments", enrollmentRoutes);
app.use("/api/grades", gradeRoutes);
app.use("/api/schedule", scheduleRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/health", healthRoutes);

app.get("/api/health", (req, res) => res.json({ status: "ok", node: "view-node" }));

// ---------- React app (View) ----------
// In production/Docker, the built React files live in client/dist.
const CLIENT_DIST = process.env.CLIENT_DIST || path.resolve(__dirname, "..", "client", "dist");
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  // Any non-API route returns index.html so React Router can handle it
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(CLIENT_DIST, "index.html")));
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`[view-node] running on http://localhost:${PORT}`));
