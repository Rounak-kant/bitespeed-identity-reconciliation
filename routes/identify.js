const express = require("express");
const router = express.Router();
const identifyContact = require("../services/identityService");

router.post("/", async (req, res) => {
  try {
    const { email, phoneNumber } = req.body;

    // ✅ Validation must be inside route
    if (!email && !phoneNumber) {
      return res.status(400).json({
        error: "At least one of email or phoneNumber must be provided."
      });
    }

    const result = await identifyContact(req.body);
    res.status(200).json(result);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: "Internal server error"
    });
  }
});

module.exports = router;