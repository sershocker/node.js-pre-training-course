const http = require("http");
const { type } = require("os");
const { title } = require("process");
const url = require("url");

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
  // TODO: Implement async JSON body parsing
  // 1. Create promise to handle async data streaming
  // 2. Listen for 'data' events to collect chunks
  // 3. Listen for 'end' event to parse complete body
  // 4. Handle JSON parsing errors gracefully
  // 5. Return empty object if no body provided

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
  // TODO: Implement path parameter extraction
  // 1. Split pattern and path by '/'
  // 2. Find segments that start with ':'
  // 3. Extract corresponding values from path
  // 4. Return object with parameter names and values
  // 5. Handle edge cases (no params, mismatched segments)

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
  // TODO: Implement consistent response sending
  // 1. Set proper HTTP status code
  // 2. Set Content-Type to application/json
  // 3. Add CORS headers for browser compatibility
  // 4. Convert data to JSON string
  // 5. Send response and end connection

  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
    "Access-Control-Allow-Headers": "Content-Type",
  });

  // Headers to set:
  // - Content-Type: application/json
  // - Access-Control-Allow-Origin: *
  // - Access-Control-Allow-Methods: GET, POST, PUT, DELETE
  // - Access-Control-Allow-Headers: Content-Type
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
  // TODO: Implement todo data validation
  // 1. Check title requirements (required, string, 1-100 chars, not whitespace-only)
  // 2. Check description (optional, string, max 500 chars)
  // 3. Check completed (optional, boolean only)
  // 4. Return validation result with errors array
  // 5. Handle update vs create validation differences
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
    // TODO: Add sample todos for testing
    // 1. Create 2-3 sample todos with proper structure
    // 2. Include variety: completed/incomplete, different dates
    // 3. Set proper id sequence for new todos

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

    // TODO: Create and start HTTP server
    // 1. Create HTTP server with request handler
    // 2. Listen on specified port
    // 3. Log server startup message
    // 4. Handle server errors
  }

  /**
   * Main request handler - routes requests to appropriate methods
   * @param {IncomingMessage} req - HTTP request
   * @param {ServerResponse} res - HTTP response
   */
  async handleRequest(req, res) {
    // TODO: Implement main request routing
    // 1. Parse URL and extract pathname, query
    // 2. Route based on HTTP method and path pattern
    // 3. Handle CORS preflight requests (OPTIONS)
    // 4. Call appropriate handler method
    // 5. Handle unknown routes with 404

    try {
      const parsedUrl = url.parse(req.url, true);
      const { pathname, query } = parsedUrl;
      const method = req.method;

      const isPreflight = this.handleCORS(req, res);
      if (isPreflight) {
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

      // Route to appropriate handler based on method and path
      // GET /todos -> getAllTodos
      // GET /todos/:id -> getTodoById
      // POST /todos -> createTodo
      // PUT /todos/:id -> updateTodo
      // DELETE /todos/:id -> deleteTodo
      // OPTIONS -> handleCORS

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
    // TODO: Implement get all todos with filtering
    // 1. Get all todos from storage
    // 2. Apply completed filter if provided in query
    // 3. Return success response with data and count
    // 4. Handle query parameter validation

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
    // TODO: Implement get todo by ID
    // 1. Extract ID from path parameters
    // 2. Find todo in storage
    // 3. Return 404 if not found
    // 4. Return success response with todo data
    // 5. Handle invalid ID format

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
    // TODO: Implement create new todo
    // 1. Parse request body
    // 2. Validate todo data
    // 3. Create new todo with generated ID and timestamps
    // 4. Add to storage
    // 5. Return 201 with created todo
    // 6. Handle validation errors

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
    // TODO: Implement update existing todo
    // 1. Extract ID from path parameters
    // 2. Find existing todo
    // 3. Parse request body
    // 4. Validate update data
    // 5. Merge changes with existing todo
    // 6. Update timestamp
    // 7. Return updated todo
    // 8. Handle not found and validation errors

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
    // TODO: Implement delete todo
    // 1. Extract ID from path parameters
    // 2. Find todo index in storage
    // 3. Return 404 if not found
    // 4. Remove from storage
    // 5. Return success message
    // 6. Handle invalid ID format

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
    // TODO: Implement CORS preflight handling
    // 1. Set CORS headers
    // 2. Return 204 No Content
    // 3. Handle preflight request properly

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
    // TODO: Implement find todo by ID
    // 1. Convert ID to number
    // 2. Search in todos array
    // 3. Return found todo or null
    // 4. Handle invalid ID format
    const index = this.findTodoIndexById(id);
    return index !== -1 ? this.todos[index] : null;
  }

  /**
   * Find todo index by ID in storage
   * @param {number|string} id - Todo ID
   * @returns {number} Todo index or -1 if not found
   */
  findTodoIndexById(id) {
    // TODO: Implement find todo index by ID
    // 1. Convert ID to number
    // 2. Find index in todos array
    // 3. Return index or -1 if not found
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
    // TODO: Implement ID generation
    // 1. Return current nextId
    // 2. Increment nextId for next use
    // 3. Handle edge cases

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
