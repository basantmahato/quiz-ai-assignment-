const express = require("express");
const { onboardingComplete } = require("../controllers/onboarding.controller");

const router = express.Router();
router.post("/complete", onboardingComplete);

module.exports = router;
