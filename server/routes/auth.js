const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const authenticate = require("../middleware/auth");

const router = express.Router();

function userView(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function makeToken(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, role = "employee", managerInviteCode } = req.body || {};
    if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Use a password with at least 8 characters." });
    }
    if (!["employee", "manager"].includes(role)) {
      return res.status(400).json({ message: "Choose a valid account type." });
    }
    if (role === "manager" && (!process.env.MANAGER_INVITE_CODE || managerInviteCode !== process.env.MANAGER_INVITE_CODE)) {
      return res.status(403).json({ message: "That manager invite code is not valid." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
    });
    res.status(201).json({ token: makeToken(user), user: userView(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "An account with that email already exists." });
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const emailInput = req.body?.email;
    const password = req.body?.password;
    if (typeof emailInput !== "string" || !emailInput.trim() || typeof password !== "string") {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    const email = emailInput.trim().toLowerCase();
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    res.json({ token: makeToken(user), user: userView(user) });
  } catch (error) {
    next(error);
  }
});

router.get("/me", authenticate, (req, res) => res.json({ user: userView(req.user) }));

module.exports = router;
