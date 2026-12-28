const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is required in server/.env");
  process.exit(1);
}

if (!process.env.MONGO_URI) {
  console.error("MONGO_URI is required in server/.env");
  process.exit(1);
}

const app = require("./app");

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully!");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error(`MongoDB connection failed (${error.name}). Check MONGO_URI and Atlas network access.`);
    process.exit(1);
  });
