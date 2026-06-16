import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json());

function toApiTask(task: any) {
  return {
    ...task,
    startDate: task.startDate === null ? null : Number(task.startDate),
    completeDate: task.completeDate === null ? null : Number(task.completeDate),
    interruptDate:
      task.interruptDate === null ? null : Number(task.interruptDate),
  };
}

// Health check
app.get("/health", (_req, res) => res.sendStatus(200));

app.get("/settings", async (req, res) => {
  try {
    let settings = await prisma.settings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await prisma.settings.create({
        data: { id: 1, workTime: 25, shortBreakTime: 5, longBreakTime: 15 },
      });
    }
    res.json(settings);
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

app.put("/settings", async (req, res) => {
  try {
    const { workTime, shortBreakTime, longBreakTime } = req.body;
    const settings = await prisma.settings.upsert({
      where: { id: 1 },
      create: { id: 1, workTime, shortBreakTime, longBreakTime },
      update: { workTime, shortBreakTime, longBreakTime },
    });
    res.json(settings);
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

app.get("/tasks", async (_req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      orderBy: { startDate: "desc" },
    });
    res.json(tasks.map(toApiTask));
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

app.post("/tasks", async (req, res) => {
  try {
    const { id, name, duration, type, startDate, completeDate, interruptDate } =
      req.body;
    const data: any = {
      id: id ?? String(Date.now()) + Math.random().toString(36).slice(2),
      name,
      duration: Number(duration),
      type,
      startDate: BigInt(startDate),
      completeDate: completeDate == null ? null : BigInt(completeDate),
      interruptDate: interruptDate == null ? null : BigInt(interruptDate),
    };

    const task = await prisma.task.create({ data });
    res.status(201).json(toApiTask(task));
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

// Compatibility: upsert via singular /task (creates if no id, updates if id provided)
app.put("/task", async (req, res) => {
  try {
    const { id, name, duration, type, startDate, completeDate, interruptDate } =
      req.body;

    if (id) {
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (duration !== undefined) updateData.duration = Number(duration);
      if (type !== undefined) updateData.type = type;
      if (startDate !== undefined && startDate !== null)
        updateData.startDate = BigInt(startDate);
      if (completeDate !== undefined)
        updateData.completeDate =
          completeDate === null ? null : BigInt(completeDate);
      if (interruptDate !== undefined)
        updateData.interruptDate =
          interruptDate === null ? null : BigInt(interruptDate);

      // remove undefined keys
      Object.keys(updateData).forEach(
        (k) => updateData[k] === undefined && delete updateData[k],
      );

      const task = await prisma.task.upsert({
        where: { id },
        create: {
          id,
          name,
          duration: Number(duration ?? 0),
          type,
          startDate: startDate ? BigInt(startDate) : BigInt(Date.now()),
          completeDate: completeDate == null ? null : BigInt(completeDate),
          interruptDate: interruptDate == null ? null : BigInt(interruptDate),
        },
        update: updateData,
      });

      res.json(toApiTask(task));
    } else {
      const newId = String(Date.now()) + Math.random().toString(36).slice(2);
      const data: any = {
        id: newId,
        name,
        duration: Number(duration),
        type,
        startDate: BigInt(startDate),
        completeDate: completeDate == null ? null : BigInt(completeDate),
        interruptDate: interruptDate == null ? null : BigInt(interruptDate),
      };

      const task = await prisma.task.create({ data });
      res.status(201).json(toApiTask(task));
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

app.patch("/tasks/:id/complete", async (req, res) => {
  try {
    const { id } = req.params;
    const { completeDate } = req.body;
    const task = await prisma.task.update({
      where: { id },
      data: { completeDate: BigInt(completeDate) },
    });
    res.json(toApiTask(task));
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

app.patch("/tasks/:id/interrupt", async (req, res) => {
  try {
    const { id } = req.params;
    const { interruptDate } = req.body;
    const task = await prisma.task.update({
      where: { id },
      data: { interruptDate: BigInt(interruptDate) },
    });
    res.json(toApiTask(task));
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

// Update a task
app.put("/tasks/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, duration, type, startDate, completeDate, interruptDate } =
      req.body;

    const data: any = {};
    if (name !== undefined) data.name = name;
    if (duration !== undefined) data.duration = Number(duration);
    if (type !== undefined) data.type = type;
    if (startDate !== undefined && startDate !== null)
      data.startDate = BigInt(startDate);
    if (completeDate !== undefined)
      data.completeDate = completeDate === null ? null : BigInt(completeDate);
    if (interruptDate !== undefined)
      data.interruptDate =
        interruptDate === null ? null : BigInt(interruptDate);

    const task = await prisma.task.update({ where: { id }, data });
    res.json(toApiTask(task));
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

app.delete("/tasks", async (_req, res) => {
  try {
    await prisma.task.deleteMany();
    res.status(204).send();
  } catch (error) {
    console.error(error);
    res.status(500).send(String(error));
  }
});

const port = Number(process.env.PORT || 3333);
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  process.exit(0);
});
