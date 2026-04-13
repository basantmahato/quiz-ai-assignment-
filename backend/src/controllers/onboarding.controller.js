const { completeOnboarding } = require("../services/onboarding.service");

async function onboardingComplete(req, res, next) {
  try {
    const out = await completeOnboarding(req.body || {});
    res.status(201).json(out);
  } catch (e) {
    next(e);
  }
}

module.exports = { onboardingComplete };
