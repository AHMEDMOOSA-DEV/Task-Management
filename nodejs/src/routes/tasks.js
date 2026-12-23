const express = require("express");
const taskController = require("../controllers/tasksController");

const router = express.Router();

router.get("/team", taskController.listTeamMembers);
router.get("/reports", taskController.getReports);
router.get("/", taskController.listTasks);
router.post("/", taskController.createTask);
router.patch("/:id", taskController.updateTask);
router.post("/:id/comments", taskController.addComment);
router.delete("/:id", taskController.deleteTask);

module.exports = router;
