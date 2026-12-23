const express = require("express");
const mongoose = require("mongoose");
const Task = require("../models/Task");
const User = require("../models/User");

const router = express.Router();
const allowedStatuses = ["todo", "in_progress", "review", "done", "skipped"];
const allowedPriorities = ["low", "medium", "high", "urgent"];
const populateFields = { path: "assignee", select: "name email role" };

function canAccess(task, user) {
  return (
    user.role === "manager" ||
    task.assignee?.equals?.(user._id) ||
    task.assignee?._id?.equals?.(user._id) ||
    task.createdBy.equals(user._id)
  );
}

function validDate(value) {
  if (value === null || value === "") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function taskInput(body, partial = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) body = {};
  const fields = ["title", "description", "status", "priority", "startDate", "dueDate", "assignee", "subtasks", "attachments"];
  const input = {};
  for (const field of fields) {
    if (body[field] !== undefined) input[field] = body[field];
  }
  if (!partial && (typeof input.title !== "string" || !input.title.trim())) return { error: "A task title is required." };
  if (input.title !== undefined && (typeof input.title !== "string" || !input.title.trim() || input.title.length > 160)) {
    return { error: "Task titles must be between 1 and 160 characters." };
  }
  if (input.description !== undefined && (typeof input.description !== "string" || input.description.length > 4000)) {
    return { error: "Descriptions cannot exceed 4,000 characters." };
  }
  if (input.status !== undefined && !allowedStatuses.includes(input.status)) {
    return { error: "Choose a valid task status." };
  }
  if (input.priority !== undefined && !allowedPriorities.includes(input.priority)) {
    return { error: "Choose a valid task priority." };
  }
  for (const field of ["startDate", "dueDate"]) {
    if (input[field] !== undefined) {
      input[field] = validDate(input[field]);
      if (input[field] === undefined) return { error: `Enter a valid ${field === "startDate" ? "start" : "due"} date.` };
    }
  }
  if (input.assignee !== undefined) {
    if (input.assignee === "" || input.assignee === null) input.assignee = null;
    else if (!mongoose.isValidObjectId(input.assignee)) return { error: "Choose a valid assignee." };
  }
  if (input.subtasks !== undefined) {
    if (!Array.isArray(input.subtasks) || input.subtasks.some((item) => !item || typeof item.title !== "string" || !item.title.trim())) {
      return { error: "Each subtask needs a title." };
    }
    input.subtasks = input.subtasks.map(({ title, completed }) => ({
      title: title.trim(),
      completed: Boolean(completed),
    }));
  }
  if (input.attachments !== undefined) {
    if (!Array.isArray(input.attachments) || input.attachments.some((item) => !item || typeof item.name !== "string" || typeof item.url !== "string" || !item.name.trim() || !item.url.trim())) {
      return { error: "Each attachment needs a name and a link." };
    }
    for (const { url } of input.attachments) {
      try {
        if (!["http:", "https:"].includes(new URL(url).protocol)) throw new Error();
      } catch {
        return { error: "Attachment links must use http or https." };
      }
    }
  }
  return { input };
}

router.get("/team", async (req, res, next) => {
  try {
    if (req.user.role !== "manager") return res.json({ members: [{ id: req.user._id, name: req.user.name, email: req.user.email }] });
    const members = await User.find({}).select("name email role").sort({ name: 1 });
    res.json({ members: members.map((member) => ({ id: member._id, name: member.name, email: member.email, role: member.role })) });
  } catch (error) {
    next(error);
  }
});

router.get("/reports", async (req, res, next) => {
  try {
    const scope = req.user.role === "manager"
      ? {}
      : { $or: [{ assignee: req.user._id }, { createdBy: req.user._id }] };
    const tasks = await Task.find(scope).select("status priority dueDate assignee");
    const statusCounts = Object.fromEntries(allowedStatuses.map((status) => [status, 0]));
    const priorityCounts = Object.fromEntries(allowedPriorities.map((priority) => [priority, 0]));
    let overdue = 0;
    for (const task of tasks) {
      statusCounts[task.status] += 1;
      priorityCounts[task.priority] += 1;
      if (task.dueDate && task.dueDate < new Date() && !["done", "skipped"].includes(task.status)) overdue += 1;
    }
    res.json({ total: tasks.length, statusCounts, priorityCounts, overdue });
  } catch (error) {
    next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const filter = req.user.role === "manager"
      ? {}
      : { $or: [{ assignee: req.user._id }, { createdBy: req.user._id }] };
    if (req.query.status && allowedStatuses.includes(req.query.status)) filter.status = req.query.status;
    if (req.query.mine === "true") filter.assignee = req.user._id;
    const tasks = await Task.find(filter)
      .populate(populateFields)
      .populate({ path: "comments.author", select: "name" })
      .sort({ dueDate: 1, updatedAt: -1 });
    res.json({ tasks });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { input, error } = taskInput(req.body);
    if (error) return res.status(400).json({ message: error });
    if (req.user.role !== "manager" && input.assignee && input.assignee !== req.user._id.toString()) {
      return res.status(403).json({ message: "Employees can only assign new tasks to themselves." });
    }
    if (req.user.role !== "manager" && !input.assignee) input.assignee = req.user._id;
    if (input.assignee) {
      const assignee = await User.findById(input.assignee).select("_id");
      if (!assignee) return res.status(400).json({ message: "That team member no longer exists." });
    }
    const task = await Task.create({ ...input, createdBy: req.user._id });
    await task.populate(populateFields);
    res.status(201).json({ task });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Task not found." });
    const task = await Task.findById(req.params.id);
    if (!task || !canAccess(task, req.user)) return res.status(404).json({ message: "Task not found." });

    const { input, error } = taskInput(req.body, true);
    if (error) return res.status(400).json({ message: error });
    if (req.user.role !== "manager") {
      const permitted = ["status", "subtasks"];
      if (Object.keys(input).some((key) => !permitted.includes(key))) {
        return res.status(403).json({ message: "Only managers can edit task details or assignments." });
      }
    }
    if (input.assignee) {
      const assignee = await User.findById(input.assignee).select("_id");
      if (!assignee) return res.status(400).json({ message: "That team member no longer exists." });
    }
    Object.assign(task, input);
    await task.save();
    await task.populate(populateFields);
    res.json({ task });
  } catch (error) {
    next(error);
  }
});

router.post("/:id/comments", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Task not found." });
    const task = await Task.findById(req.params.id);
    if (!task || !canAccess(task, req.user)) return res.status(404).json({ message: "Task not found." });
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text || text.length > 2000) return res.status(400).json({ message: "Comments must be between 1 and 2,000 characters." });
    task.comments.push({ author: req.user._id, name: req.user.name, text });
    await task.save();
    await task.populate(populateFields);
    await task.populate({ path: "comments.author", select: "name" });
    res.status(201).json({ task });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (req.user.role !== "manager") return res.status(403).json({ message: "Only managers can delete tasks." });
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Task not found." });
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found." });
    res.json({ message: "Task deleted." });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
