const path = require("node:path");
const { app } = require("electron");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.setPath("userData", path.join(app.getPath("appData"), "workspace-drawer"));

app.whenReady().then(async () => {
  const runtime = require("../dist-electron/main/runtime/index.js");
  const events = [];
  const off = runtime.eventBus.onAll((event) => {
    events.push(event);
    console.log(`[event] ${event.eventType} state=${event.runtimeState}`);
  });

  try {
    await runtime.initAgentRuntime();

    const task = runtime.enqueue({
      type: "shopping",
      platform: "meituan",
      params: {
        keyword: "奶茶",
        budget: 25,
        priority: "cheap",
        quantity: 1,
      },
    });

    const deadline = Date.now() + 240000;
    while (Date.now() < deadline) {
      const state = await runtime.getRuntimeState();
      if (!state.running && state.currentTask === null && Date.now() - task.createdAt > 3000) {
        break;
      }
      await wait(1000);
    }

    await wait(1000);
    const taskEvents = events.filter((event) => event.taskId === task.id);
    const summary = taskEvents.map((event) => ({
      eventType: event.eventType,
      runtimeState: event.runtimeState,
      payload: event.payload,
    }));
    console.log("[summary] " + JSON.stringify({ taskId: task.id, events: summary }, null, 2));

    try {
      const storage = require("../dist-electron/main/taskData/storage/eventStorage.js");
      if (typeof storage.flushNow === "function") {
        await storage.flushNow();
      }
    } catch (error) {
      console.error("[warn] event flush failed: " + (error instanceof Error ? error.message : String(error)));
    }

    const hasTerminalEvent = taskEvents.some((event) => event.eventType === "TASK_FINISH_EVENT");
    const hasObservedResult = taskEvents.some((event) =>
      event.eventType === "OCR_EVENT" ||
      event.eventType === "RECOVERY_EVENT" ||
      event.eventType === "ERROR_EVENT"
    );
    process.exitCode = hasTerminalEvent && hasObservedResult ? 0 : 2;
  } catch (error) {
    console.error(error instanceof Error ? error.stack : String(error));
    process.exitCode = 1;
  } finally {
    off();
    app.quit();
  }
});
