const http = require("http");
const { type } = require("os");
const { title } = require("process");
const url = require("url");
const path = require("node:path");
const fs = require("node:fs/promises");

/**
 * Todo REST API Server
 * Built with Node.js built-in HTTP module
 * Supports full CRUD operations with in-memory storage
 */

/**
 * Parse JSON request body from HTTP request
 * @param {IncomingMessage} req - HTTP request object
 * @returns {Promise<Object>} Parsed JSON data
 */
function parseBody(req) {
  return new Promise((resolve, reject) => {
    req.setEncoding("utf-8");
    let rawData = "";

    req.on("data", (chunk) => {
      rawData += chunk;
    });

    req.on("end", () => {
      if (!rawData.trim()) {
        resolve({});
        return;
      }
      try {
        const data = JSON.parse(rawData);
        resolve(data);
      } catch (err) {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", (error) => {
      console.log("Request error");
      reject(error);
    });
  });
}

/**
 * Extract path parameters from URL pattern
 * @param {string} pattern - URL pattern like '/todos/:id'
 * @param {string} path - Actual path like '/todos/123'
 * @returns {Object} Extracted parameters like { id: "123" }
 */
function parsePathParams(pattern = "", path = "") {
  if (typeof pattern !== "string" || typeof path !== "string") return null;

  let splitPattern = pattern
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .split("/");
  let splitPath = path
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .split("/");

  if (splitPattern.length !== splitPath.length) return null;

  const params = {};

  for (let num = 0; num < splitPattern.length; num++) {
    if (splitPattern[num].startsWith(":") && splitPath[num] !== "" && splitPattern[num].length > 1) {
      params[splitPattern[num].slice(1)] = splitPath[num];
    } else if (splitPattern[num] !== splitPath[num]) return null;
  }
  return params;
}

/**
 * Send consistent JSON response
 * @param {ServerResponse} res - HTTP response object
 * @param {number} statusCode - HTTP status code
 * @param {Object} data - Response data
 */
function sendResponse(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
    "Access-Control-Allow-Headers": "Content-Type",
  });

  if (statusCode === 204) res.end();
  else res.end(JSON.stringify(data));
}

/**
 * Validate todo data according to business rules
 * @param {Object} todoData - Todo data to validate
 * @param {boolean} isUpdate - Whether this is an update operation
 * @returns {Object} Validation result with errors array
 */
function validateTodo(todoData, isUpdate = false) {
  const errors = [];
  if (typeof todoData !== "object" || todoData === null || Array.isArray(todoData))
    errors.push("todoData must be object");
  else {
    if (todoData.title === undefined) {
      if (!isUpdate) errors.push("todoData.title is required");
    } else {
      if (typeof todoData.title !== "string") errors.push("todoData.title must be string");
      else {
        if (todoData.title.trim().length < 1 || todoData.title.length > 100)
          errors.push("todoData.title must contain 1-100 chars");
      }
    }

    if (todoData.description !== undefined) {
      if (typeof todoData.description !== "string") errors.push("todoData.description must be string");
      else {
        if (todoData.description.length > 500) errors.push("todoData.description must contain max 500 chars");
      }
    }

    if (todoData.completed !== undefined) {
      if (typeof todoData.completed !== "boolean") errors.push("todoData.completed must be boolean");
    }
  }

  if (errors.length > 0) return { isValid: false, errors };
  return { isValid: true, errors };
}

/**
 * TodoServer Class - Main HTTP server for Todo API
 */
class TodoServer {
  constructor(port = 3000) {
    // TODO: Initialize server properties
    // 1. Set port number
    // 2. Initialize empty todos array
    // 3. Set nextId counter for new todos
    // 4. Initialize with sample data

    this.port = port;
    this.todos = [];
    this.nextId = 1;

    // Sample todos for testing
    this.initializeSampleData();
  }

  /**
   * Initialize server with sample todo data
   */
  initializeSampleData() {
    const date = Date.now();

    const sampleTodos = [
      {
        id: this.generateNextId(),
        title: "task 1",
        description: "My first task",
        completed: false,
        createdAt: date + 40000,
        updatedAt: date + 40000,
      },
      {
        id: this.generateNextId(),
        title: "task 2",
        description: "My second task",
        completed: false,
        createdAt: date + 10000,
        updatedAt: date + 10000,
      },
      {
        id: this.generateNextId(),
        title: "task 3",
        description: "My third task",
        completed: true,
        createdAt: date + 200000,
        updatedAt: date + 200000,
      },
    ];
    this.todos = sampleTodos;
  }

  /**
   * Start the HTTP server
   */
  start() {
    const server = http.createServer((req, res) => {
      this.handleRequest(req, res);
    });

    server.on("error", (error) => {
      console.error("Server error", error.message);
      if (error.code === "EADDRINUSE") {
        console.log("Reloading with port:", ++this.port);
        this.start();
      }
    });

    server.listen(this.port, () => {
      console.log(`Server is running: http:/localhost:${this.port}`);
    });
  }

  /**
   * Main request handler - routes requests to appropriate methods
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   */
  async handleRequest(req, res) {
    try {
      const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
      const { pathname, query } = parsedUrl;
      const method = req.method;

      const isPreflight = this.handleCORS(req, res);
      if (isPreflight) {
        return;
      }

      if (pathname === "/" && method === "GET") {
        try {
          const pathFile = path.join(__dirname, "index.html");
          const html = await fs.readFile(pathFile, "utf-8");
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
          });
          res.end(html);
        } catch {
          sendResponse(res, 500, { success: false, error: "Page loading failed " });
        }
        return;
      }

      const itemParsed = parsePathParams("/todos/:id", pathname);

      if (parsePathParams("/todos", pathname)) {
        if (method === "GET") {
          await this.getAllTodos(req, res, query);
          return;
        }
        if (method === "POST") {
          await this.createTodo(req, res);
          return;
        }
      }

      if (itemParsed) {
        if (method === "GET") {
          await this.getTodoById(req, res, itemParsed);
          return;
        }
        if (method === "PUT") {
          await this.updateTodo(req, res, itemParsed);
          return;
        }
        if (method === "DELETE") {
          await this.deleteTodo(req, res, itemParsed);
          return;
        }
      }

      sendResponse(res, 404, {
        success: false,
        error: "Route not found",
      });
    } catch (error) {
      console.error("Request handling error:", error);
      sendResponse(res, 500, {
        success: false,
        error: "Internal server error",
      });
    }
  }

  /**
   * Handle GET /todos - Get all todos with optional filtering
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   * @param {Object} query - URL query parameters
   */
  async getAllTodos(req, res, query) {
    let result = this.todos;

    if (query === undefined) {
      sendResponse(res, 200, { success: true, data: result, count: result.length });
      return;
    } else {
      if (query !== null && typeof query === "object" && query.completed !== undefined && query.completed !== null) {
        if (query.completed === "false" || query.completed === "true") {
          const filteredData = result.filter((todo) => todo.completed.toString() === query.completed.toString());
          sendResponse(res, 200, { success: true, data: filteredData, count: filteredData.length });
          return;
        } else {
          sendResponse(res, 400, { success: false, error: "Invalid completed query data" });
          return;
        }
      } else {
        sendResponse(res, 200, { success: true, data: result, count: result.length });
        return;
      }
    }
  }

  /**
   * Handle GET /todos/:id - Get specific todo by ID
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   * @param {Object} params - Path parameters
   */
  async getTodoById(req, res, params) {
    if (!params || typeof params !== "object" || Array.isArray(params) || params.id === undefined) {
      sendResponse(res, 400, {
        success: false,
        error: "Invalid id params data",
      });
      return;
    }

    const index = this.findTodoIndexById(params.id);
    if (index === -1) {
      sendResponse(res, 404, {
        success: false,
        error: "Todo item not found",
      });
      return;
    }

    sendResponse(res, 200, {
      success: true,
      data: this.todos[index],
    });
  }

  /**
   * Handle POST /todos - Create new todo
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   */
  async createTodo(req, res) {
    let body = {};

    try {
      body = await parseBody(req);
    } catch (error) {
      sendResponse(res, 400, {
        success: false,
        error: error.message,
      });
      return;
    }
    const validData = validateTodo(body, false);
    if (!validData.isValid) {
      sendResponse(res, 400, {
        success: false,
        error: validData.errors,
      });
      return;
    }

    const newTodo = {
      id: this.generateNextId(),
      title: body.title.trim(),
      description: body.description !== undefined ? body.description : "",
      completed: body.completed !== undefined ? body.completed : false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.todos.push(newTodo);
    sendResponse(res, 201, { success: true, data: newTodo });
  }

  /**
   * Handle PUT /todos/:id - Update existing todo
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   * @param {Object} params - Path parameters
   */
  async updateTodo(req, res, params) {
    const id = this.findTodoIndexById(params.id);
    if (id === -1) {
      sendResponse(res, 400, {
        success: false,
        error: "Invalid id data",
      });
      return;
    }

    let origData = this.todos[id];

    let body = {};

    try {
      body = await parseBody(req);
    } catch (error) {
      sendResponse(res, 400, {
        success: false,
        error: error.message,
      });
      return;
    }

    const validData = validateTodo(body, true);
    if (!validData.isValid) {
      sendResponse(res, 400, {
        success: false,
        error: validData.errors,
      });
      return;
    }

    const updateTodo = {
      id: origData.id,
      title: body.title !== undefined ? body.title.trim() : origData.title,
      description: body.description !== undefined ? body.description : origData.description,
      completed: body.completed !== undefined ? body.completed : origData.completed,
      createdAt: origData.createdAt,
      updatedAt: Date.now(),
    };

    this.todos[id] = updateTodo;
    sendResponse(res, 200, { success: true, data: updateTodo });
  }

  /**
   * Handle DELETE /todos/:id - Delete todo
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   * @param {Object} params - Path parameters
   */
  async deleteTodo(req, res, params) {
    const index = this.findTodoIndexById(params.id);
    if (index === -1) {
      sendResponse(res, 400, {
        success: false,
        error: "Invalid id data",
      });
      return;
    }

    this.todos.splice(index, 1);
    sendResponse(res, 200, {
      success: true,
      message: "Todo removed sucessful",
    });
    return;
  }

  /**
   * Handle CORS preflight requests
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   */
  handleCORS(req, res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Max-Age", "86400");

    if (req.method === "OPTIONS") {
      sendResponse(res, 204, {});
      return true;
    }

    return false;
  }

  /**
   * Find todo by ID in storage
   * @param {number|string} id - Todo ID
   * @returns {Object|null} Found todo or null
   */
  findTodoById(id) {
    const index = this.findTodoIndexById(id);
    return index !== -1 ? this.todos[index] : null;
  }

  /**
   * Find todo index by ID in storage
   * @param {number|string} id - Todo ID
   * @returns {number} Todo index or -1 if not found
   */
  findTodoIndexById(id) {
    d;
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

  /**
   * Generate next available ID
   * @returns {number} Next ID
   */
  generateNextId() {
    return this.nextId++;
  }
}

// Export the TodoServer class
module.exports = TodoServer;

// Example usage (for testing):
const isReadyToTest = true;

if (isReadyToTest) {
  // Start server for testing
  const server = new TodoServer(3000);
  server.start();

  console.log("🚀 Todo Server starting...");
  console.log("📝 Replace TODO comments with implementation");
  console.log("🧪 Run task-04-test.js to verify functionality");
}

// If this file is run directly, start the server
if (require.main === module) {
  const server = new TodoServer(3000);
  server.start();
}
