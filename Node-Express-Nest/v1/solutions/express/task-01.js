const express = require("express");

/**
 * Logger middleware
 * Logs method, path, and timestamp for every request.
 */
function logger(req, res, next) {
  if (!req.executionLog) {
    req.executionLog = [];
  }

  console.log(`[LOGGER] ${req.method} ${req.path} - ${new Date().toISOString()}`);

  req.executionLog.push("logger");

  next();
}

/**
 * Timer middleware
 * Records how long the request took to process.
 */
function timer(req, res, next) {
  if (!req.executionLog) {
    req.executionLog = [];
  }
  req.startTime = Date.now();
  req.executionLog.push("timer");
  res.on("finish", () => {
    console.log(`[TIMER] ${req.method} ${req.path} - ${Date.now() - req.startTime}ms`);
  });
  next();
}

/**
 * Header injector middleware
 * Adds a custom response header to every response.
 */
function headerInjector(headers = { "X-Powered-By-Course": "node-express-nest" }) {
  return (req, res, next) => {
    if (!req.executionLog) {
      req.executionLog = [];
    }
    res.set(headers);
    req.executionLog.push("headerInjector");

    next();
  };
}

function headerChecking(req, res, next) {
  if (req.get("User-Agent")) {
    next();
  } else {
    res.status(400).json({ success: false, error: "Missing `User-Agent` header" });
  }
}

function delay(time) {
  return new Promise((resolve) => setTimeout(resolve, time));
}

/**
 * Build and configure the Express app for this task.
 * Does not call listen() so it can be reused by tests.
 * @returns {import("express").Express}
 */
function createApp(header = { "X-Powered-By-Course": "node-express-nest" }, maxLogs = 50) {
  const app = express();
  app.locals.executionLogs = [];
  app.locals.maxLogs = maxLogs;

  app.use((req, res, next) => {
    res.on("finish", () => {
      const entry = {
        method: req.method,
        path: req.path,
        timestamp: new Date().toISOString(),
        executionLog: [...(req.executionLog || [])],
      };

      const logs = app.locals.executionLogs;
      logs.push(entry);
      if (logs.length > app.locals.maxLogs) {
        logs.shift();
      }
    });

    next();
  });

  //app.use(headerChecking);
  app.use(logger);
  app.use(timer);
  app.use(headerInjector(header));

  app.get("/", async (req, res) => {
    res.json({ success: true, message: "Welcome to the Middleware Playground!" });
  });

  app.get("/about", async (req, res) => {
    res.json({ success: true, data: { name: "Middleware Playground", version: "1.0.0" } });
  });

  app.get("/sequence", async (req, res) => {
    res.json({ success: true, executionLog: req.executionLog });
  });

  app.get("/slow", async (req, res) => {
    await delay(1000);
    res.json({ success: true, message: "Slow route" });
  });

  app.get("/logs", async (req, res) => {
    res.json({ success: true, logs: app.locals.executionLogs });
  });

  return app;
}

module.exports = { createApp, logger, timer, headerInjector };

// If this file is run directly, start the server
if (require.main === module) {
  const app = createApp();
  const port = process.env.PORT || 4001;
  app.listen(port, () => {
    console.log("=== Middleware Playground Server Started ===");
    console.log(`Server running on http://localhost:${port}`);
  });
}
