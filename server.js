const express = require("express");
const sequelize = require("./config/db");
const identifyRoute = require("./routes/identify");
require("dotenv").config();

const app = express();
app.use(express.json());

app.use("/identify", identifyRoute);

sequelize.sync().then(() => {
  console.log("Database synced");
  app.listen(process.env.PORT, () => {
    console.log(`Server running on port ${process.env.PORT}`);
  });
});