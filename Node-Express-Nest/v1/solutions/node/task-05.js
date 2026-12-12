/**
 * task-05.js
 * Extend your Task 04 server by adding EventEmitter functionality,
 * logging, analytics, and new endpoints.
 *
 * Implement all TODOs below.
 */

const http = require("http");
const url = require("url");
const { EventEmitter } = require("events");

// ---------- Utilities ----------

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(data);
}

function parseIdFromPath(pathname) {
  const m = pathname.match(/^\/todos\/(\d+)$/);
  return m ? Number(m[1]) : null;
}

async function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      if (!data) return resolve({});
      try {
        const json = JSON.parse(data);
        resolve(json);
      } catch (e) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function nowISO() {
  return new Date().toISOString();
}

// ---------- Analytics ----------

class AnalyticsTracker {
  constructor() {
    this.stats = {
      totalCreated: 0,
      totalUpdated: 0,
      totalDeleted: 0,
      totalViews: 0,
      errors: 0,
      dailyStats: {},
    };
  }
  _bumpDaily(field) {
    const date = nowISO().slice(0, 10);
    if (!Object.hasOwn(this.stats.dailyStats, date)) {
      this.stats.dailyStats[date] = {
        created: 0,
        updated: 0,
        deleted: 0,
        views: 0,
      };
    }
    this.stats.dailyStats[date][field]++;
  }

  trackCreated() {
    // TODO: implement tracking logic
    this.stats.totalCreated++;
    this._bumpDaily("created");
  }
  trackUpdated() {
    // TODO: implement tracking logic
    this.stats.totalUpdated++;
    this._bumpDaily("updated");
  }
  trackDeleted() {
    // TODO: implement tracking logic
    this.stats.totalDeleted++;
    this._bumpDaily("deleted");
  }
  trackViewed() {
    // TODO: implement tracking logic
    this.stats.totalViews++;
    this._bumpDaily("views");
  }
  trackError() {
    // TODO: implement tracking logic
    this.stats.errors++;
  }
  getStats() {
    // TODO: implement stats retrieval
    return this.stats;
  }
}

// ---------- Console Logger ----------
class ConsoleLogger {
  todoCreated(data) {
    console.log(`📝 [${data.timestamp}] Created "${data.todo.title}" (ID: ${data.todo.id})`);
  }
  todoUpdated(data) {
    console.log(`✏️  [${data.timestamp}] Updated ID ${data.newTodo.id}; changed: ${data.changes.join(", ")}`);
  }
  todoDeleted(data) {
    console.log(`🗑️  [${data.timestamp}] Deleted "${data.todo.title}" (ID: ${data.todo.id})`);
  }
  todoViewed(data) {
    console.log(`👁️  [${data.timestamp}] Viewed ID ${data.todo.id}`);
  }
  todosListed(data) {
    console.log(`📃 [${data.timestamp}] Listed todos count=${data.count}`);
  }
  todoNotFound(data) {
    console.warn(`⚠️  [${data.timestamp}] Not found: id=${data.todoId} op=${data.operation}`);
  }
  validationError(data) {
    console.error(`❌ [${data.timestamp}] Validation error: ${data.errors.join(", ")}`);
  }
  serverError(data) {
    console.error(`💥 [${data.timestamp}] Server error in ${data.operation}: ${data.error && data.error.message}`);
  }
}

// ---------- Validation ----------
function validateTodoPayload(payload, isCreate = false) {
  const errors = [];
  const out = {};

  if (payload === null || payload === undefined || typeof payload !== "object" || Array.isArray(payload)) {
    errors.push("Input data invalid format");
    return { errors, values: out };
  }
  if (payload.title === undefined) {
    if (isCreate) {
      errors.push("payload.title is required");
    }
  } else {
    if (typeof payload.title !== "string" || payload.title.trim().length === 0 || payload.title.length > 100) {
      errors.push("payload.title invalid data");
    } else {
      out.title = payload.title.trim();
    }
  }

  if (payload.description !== undefined) {
    if (typeof payload.description !== "string") errors.push("payload.description must be string");
    else {
      if (payload.description.length > 500) {
        errors.push("payload.description must contain max 500 chars");
      } else {
        out.description = payload.description.trim();
      }
    }
  } else if (isCreate) {
    out.description = "";
  }

  if (payload.completed !== undefined) {
    if (typeof payload.completed !== "boolean") {
      errors.push("payload.completed must be boolean");
    } else {
      out.completed = payload.completed;
    }
  } else if (isCreate) {
    out.completed = false;
  }

  return { errors, values: out };
}

class TodoServer extends EventEmitter {
  constructor(port = 3000) {
    super();
    this.port = port;
    this.todos = [];
    this.nextId = 1;

    this.analytics = new AnalyticsTracker();
    this.logger = new ConsoleLogger();
    this.recentEvents = [];
    // TODO: initialize analytics tracker
    // TODO: initialize logger
    // TODO: initialize recent events list keeping last 100 events
    this.server = null;

    this._wireDefaultListeners();
  }

  _wireDefaultListeners() {
    const remember = (eventType) => (data) => {
      this.recentEvents.push({ eventType, timestamp: nowISO(), data });
      if (this.recentEvents.length > 100) this.recentEvents.shift();
    };
    // Remember all key events for /events
    [
      "todoCreated",
      "todoUpdated",
      "todoDeleted",
      "todoViewed",
      "todosListed",
      "todoNotFound",
      "validationError",
      "serverError",
    ].forEach((evt) => this.on(evt, remember(evt)));

    // Logging
    this.on("todoCreated", (d) => this.logger.todoCreated(d));
    this.on("todoUpdated", (d) => this.logger.todoUpdated(d));
    this.on("todoDeleted", (d) => this.logger.todoDeleted(d));
    this.on("todoViewed", (d) => this.logger.todoViewed(d));
    this.on("todosListed", (d) => this.logger.todosListed(d));
    this.on("todoNotFound", (d) => this.logger.todoNotFound(d));
    this.on("validationError", (d) => this.logger.validationError(d));
    this.on("serverError", (d) => this.logger.serverError(d));

    // Analytics
    this.on("todoCreated", () => this.analytics.trackCreated());
    this.on("todoUpdated", () => this.analytics.trackUpdated());
    this.on("todoDeleted", () => this.analytics.trackDeleted());
    this.on("todoViewed", () => this.analytics.trackViewed());
    this.on("validationError", () => this.analytics.trackError());
    this.on("serverError", () => this.analytics.trackError());
  }

  /**
   * Start the server
   */
  async start() {
    try {
      if (this.server && this.server.listening) {
        throw new Error("Server is already started");
      }
      if (!this.server) {
        this.server = http.createServer((req, res) => {
          this._handleRequest(req, res);
        });
      }

      this.server.on("error", (error) => {
        console.error("Server error", error.message);
        if (error.code === "EADDRINUSE") {
          console.log("Reloading with port:", ++this.port);
          this.start();
        }
      });

      this.server.listen(this.port, () => {
        console.log(`Server is running: http:/localhost:${this.port}`);
      });
    } catch (error) {
      console.log(`Server start failed: ${error}`);
    }
  }

  /**
   * Stop the server
   */
  async stop() {
    try {
      if (!this.server || !this.server.listening) {
        throw new Error("Server not started");
      }

      await new Promise((resolve, reject) => {
        this.server.close((error) => {
          this.server = null;
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    } catch (error) {
      console.log(`Server stop failed: ${error}`);
    }
  }

  /**
   * Handle incoming requests
   */
  async _handleRequest(req, res) {
    const requestInfo = {
      method: req.method,
      url: req.url,
      userAgent: req.headers["user-agent"] || "",
      ip: req.socket?.remoteAddress || "",
    };
    try {
      const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

      const { pathname, searchParams } = parsedUrl;
      const method = req.method;

      if (method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        });
        res.end();
        return;
      }

      if (pathname === "/todos") {
        if (method === "GET") {
          await this._getAllTodos(req, res, searchParams, requestInfo);
          return;
        }

        if (method === "POST") {
          await this._createTodo(req, res, requestInfo);
          return;
        }
      }

      const todoId = parseIdFromPath(pathname);
      if (pathname.startsWith("/todos/") && todoId === null) {
        const rawId = pathname.slice("/todos/".length);
        this.emit("todoNotFound", {
          todoId: rawId,
          operation: "getTodoById",
          requestInfo,
          timestamp: nowISO(),
        });
        sendJson(res, 404, { success: false, error: "Todo not found" });
        return;
      }

      if (todoId !== null) {
        if (method === "GET") {
          await this._getTodoById(req, res, todoId, requestInfo);
          return;
        }
        if (method === "PUT") {
          await this._updateTodo(req, res, todoId, requestInfo);
          return;
        }
        if (method === "DELETE") {
          await this._deleteTodo(req, res, todoId, requestInfo);
          return;
        }
      }

      if (pathname === "/analytics" && method === "GET") {
        await this._getAnalytics(res);
        return;
      }

      if (pathname === "/events" && method === "GET") {
        await this._getEvents(res, searchParams, requestInfo);
        return;
      }

      sendJson(res, 404, {
        success: false,
        error: "Route not found",
      });
    } catch (error) {
      this.emit("serverError", {
        error,
        operation: "_handleRequest",
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 500, { success: false, error: "Internal server error" });
    }
  }

  async _getAllTodos(req, res, searchParams, requestInfo) {
    let data = this.todos;
    const filters = {};
    const completedParam = searchParams.get("completed");

    if (completedParam !== null) {
      if (completedParam === "true" || completedParam === "false") {
        const isCompleted = completedParam === "true";
        filters.completed = isCompleted;
        data = this.todos.filter((todo) => todo.completed === isCompleted);
      } else {
        this.emit("validationError", {
          errors: ["Invalid completed query parameter"],
          data: { completed: completedParam },
          requestInfo,
          timestamp: nowISO(),
        });
        sendJson(res, 400, {
          success: false,
          error: "Invalid completed query parameter",
        });
        return;
      }
    }

    const count = data.length;

    this.emit("todosListed", {
      todos: data,
      count,
      filters,
      timestamp: nowISO(),
      requestInfo,
    });

    sendJson(res, 200, {
      success: true,
      data,
      count,
    });
  }

  _findTodoIndexById(id) {
    if (typeof id === "number") {
      if (id > 0) {
        return this.todos.findIndex((todo) => todo.id === id);
      } else return -1;
    }
    if (typeof id === "string") {
      const numId = parseInt(id, 10);
      if (Number.isNaN(numId) || numId < 1 || !/^\d+$/.test(id.trim())) return -1;
      return this.todos.findIndex((todo) => todo.id === numId);
    }
    return -1;
  }

  _generateNextId() {
    return this.nextId++;
  }

  async _getTodoById(req, res, todoId, requestInfo) {
    const index = this._findTodoIndexById(todoId);

    if (index === -1) {
      this.emit("todoNotFound", {
        todoId,
        operation: "getTodoById",
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 404, { success: false, error: "Todo not found" });
      return;
    }

    const todo = this.todos[index];
    this.emit("todoViewed", {
      todo,
      timestamp: nowISO(),
      requestInfo,
    });

    sendJson(res, 200, { success: true, data: todo });
  }

  async _createTodo(req, res, requestInfo) {
    let body;
    try {
      body = await parseBody(req);
    } catch (error) {
      this.emit("validationError", {
        errors: [error.message],
        data: null,
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 400, { success: false, error: error.message });
      return;
    }

    const { errors, values } = validateTodoPayload(body, true);
    if (errors.length > 0) {
      this.emit("validationError", {
        errors,
        data: body,
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 400, { success: false, error: errors });
      return;
    }

    const now = Date.now();
    const newTodo = {
      id: this._generateNextId(),
      title: values.title,
      description: values.description !== undefined ? values.description : "",
      completed: values.completed !== undefined ? values.completed : false,
      createdAt: now,
      updatedAt: now,
    };

    this.todos.push(newTodo);
    this.emit("todoCreated", {
      todo: newTodo,
      timestamp: nowISO(),
      requestInfo,
    });

    sendJson(res, 201, { success: true, data: newTodo });
  }

  async _updateTodo(req, res, todoId, requestInfo) {
    const index = this._findTodoIndexById(todoId);

    if (index === -1) {
      this.emit("todoNotFound", {
        todoId,
        operation: "updateTodo",
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 404, { success: false, error: "Todo not found" });
      return;
    }

    let body;
    try {
      body = await parseBody(req);
    } catch (error) {
      this.emit("validationError", {
        errors: [error.message],
        data: null,
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 400, { success: false, error: error.message });
      return;
    }

    const { errors, values } = validateTodoPayload(body, false);
    if (errors.length > 0) {
      this.emit("validationError", {
        errors,
        data: body,
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 400, { success: false, error: errors });
      return;
    }

    const oldTodo = { ...this.todos[index] };
    const newTodo = {
      ...oldTodo,
      title: values.title !== undefined ? values.title : oldTodo.title,
      description: values.description !== undefined ? values.description : oldTodo.description,
      completed: values.completed !== undefined ? values.completed : oldTodo.completed,
      updatedAt: Date.now(),
    };

    const changes = [];
    if (oldTodo.title !== newTodo.title) changes.push("title");
    if (oldTodo.description !== newTodo.description) changes.push("description");
    if (oldTodo.completed !== newTodo.completed) changes.push("completed");

    this.todos[index] = newTodo;
    this.emit("todoUpdated", {
      oldTodo,
      newTodo,
      changes,
      timestamp: nowISO(),
      requestInfo,
    });

    sendJson(res, 200, { success: true, data: newTodo });
  }

  async _deleteTodo(req, res, todoId, requestInfo) {
    const index = this._findTodoIndexById(todoId);

    if (index === -1) {
      this.emit("todoNotFound", {
        todoId,
        operation: "deleteTodo",
        requestInfo,
        timestamp: nowISO(),
      });
      sendJson(res, 404, { success: false, error: "Todo not found" });
      return;
    }

    const [deletedTodo] = this.todos.splice(index, 1);
    this.emit("todoDeleted", {
      todo: deletedTodo,
      timestamp: nowISO(),
      requestInfo,
    });

    sendJson(res, 200, {
      success: true,
      message: "Todo removed successfully",
    });
  }

  async _getAnalytics(res) {
    sendJson(res, 200, {
      success: true,
      data: this.analytics.getStats(),
    });
  }

  async _getEvents(res, searchParams, requestInfo) {
    const rawLast = searchParams.get("last");
    let limit = 10;

    if (rawLast !== null) {
      if (!/^\d+$/.test(rawLast.trim())) {
        this.emit("validationError", {
          errors: ["Query parameter 'last' must be a positive integer"],
          data: { last: rawLast },
          requestInfo,
          timestamp: nowISO(),
        });
        sendJson(res, 400, {
          success: false,
          error: "Query parameter 'last' must be a positive integer",
        });
        return;
      }

      limit = Number(rawLast);
      if (limit <= 0) {
        this.emit("validationError", {
          errors: ["Query parameter 'last' must be greater than 0"],
          data: { last: rawLast },
          requestInfo,
          timestamp: nowISO(),
        });
        sendJson(res, 400, {
          success: false,
          error: "Query parameter 'last' must be greater than 0",
        });
        return;
      }
    }

    const events = (this.recentEvents || []).slice(-limit);
    sendJson(res, 200, {
      success: true,
      data: events,
    });
  }
}

module.exports = { TodoServer };

const server = new TodoServer(3000);
server.start();
