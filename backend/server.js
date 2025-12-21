const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));

mongoose.connect("YOUR_MONGODB_URI");

app.use("/api/user", require("./routes/user.routes"));

app.listen(5000, () => console.log("Server running on port 5000"));
