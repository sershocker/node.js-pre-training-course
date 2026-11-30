const fs = require("fs/promises");
const fsCallback = require("fs");
const util = require("util");
const path = require("path");
const readline = require("node:readline");
const { match } = require("node:assert");

/**
 * Event Loop Analysis and Async Debugging
 * Learn Node.js event loop phases and fix broken async code
 */

/**
 * Analyze execution order of event loop phases
 * @returns {object} Analysis of execution order
 */
function analyzeEventLoop() {
  const analysis = {
    phases: ["Timers", "Pending", "Idle", "Poll", "Check", "Close"],
    executionOrder: [
      "Sync code",
      "Microtask.nextTick",
      "Microtask.promise",
      "Timers",
      "Pending",
      "Idle",
      "Poll",
      "Check",
      "Close",
    ],
    explanations: [
      "Sync phase running first, before event loop",
      "Microtasks running after every phase and between macrotasks, nextTick() queue have priority over promise() queue",
      "Timers phase (setInterval() and setTimeout()) is first phase in Event loop, running all expired timers",
      "Pending Callbacks phase running system callbacks",
      "Idle phase running system node.js phases",
      "Poll phase wait for finishing input/output operations, requests and writing/reading",
      "Check phase running setImmediate() macrotasks",
      "Close phase running close operations (socket.on('close', ...)",
    ],
  };

  return analysis;
}

/**
 * Predict execution order for code snippets
 * @param {string} snippet - Code snippet identifier
 * @returns {array} Predicted execution order
 */
function predictExecutionOrder(snippet) {
  const predictions = {
    snippet1: [
      // Basic event loop snippet predictions
      logWithPhase("Start", "sync"),
      logWithPhase("End", "sync"),
      logWithPhase("Next Tick 1", "Microtask"),
      logWithPhase("Next Tick 2", "Microtask"),
      logWithPhase("Promise 1", "Microtask"),
      logWithPhase("Promise 2", "Microtask"),
      logWithPhase("Timer 1", "Timers"),
      logWithPhase("Timer 2", "Timers"),
      logWithPhase("Immediate 1", "check"),
      logWithPhase("Immediate 2", "check"),
    ],
    snippet2: [
      logWithPhase("=== Start ===", "sync"),
      logWithPhase("=== End ===", "sync"),
      logWithPhase("NextTick", "Microtask"),
      logWithPhase("Nested NextTick", "Microtask"),
      logWithPhase("Timer", "Timers"),
      logWithPhase("NextTick in Timer", "Microtask"),
      logWithPhase("fs.readFile", "Poll"),
      logWithPhase("NextTick in readFile", "Microtask"),
      logWithPhase("Immediate", "Check"),
      logWithPhase("NextTick in Immediate", "Microtask"),
      logWithPhase("Immediate in readFile", "Check"),
      logWithPhase("Timer in readFile", "Timers"),
      // File system operations snippet predictions
    ],
  };

  return predictions[snippet] || [];
}

/**
 * Fix race condition in file processing
 * @returns {Promise} Promise that resolves when files are processed
 */
async function fixRaceCondition() {
  const files = ["file1.txt", "file2.txt", "file3.txt"];
  try {
    const promises = files.map((file) => {
      if (typeof file !== "string") throw new Error("Incorrect filename");
      const fullPath = path.join(__dirname, "test-data", file);
      return fs.readFile(fullPath, "utf-8");
    });
    const raw = await Promise.all(promises);
    return raw.map((value) => value.toUpperCase());
  } catch (error) {
    throw new Error(`Failed to process files: ${error.message}`);
  }
}

/**
 * Convert callback hell to async/await
 * @param {number} userId - User ID to process
 * @returns {Promise} Promise that resolves with processed user data
 */
async function fixCallbackHell(userId) {
  try {
    const userData = await fs.readFile(path.join(__dirname, "test-data", `user-${userId}.json`), "utf8");
    const user = JSON.parse(userData);
    const prefData = fs.readFile(path.join(__dirname, "test-data", `preferences-${user.id}.json`), "utf8");
    const activityData = fs.readFile(path.join(__dirname, "test-data", `activity-${user.id}.json`), "utf8");

    const rawData = await Promise.all([prefData, activityData]);

    const combinedData = {
      user,
      preferences: JSON.parse(rawData[0]),
      activity: JSON.parse(rawData[1]),
      processedAt: new Date(),
    };
    await fs.writeFile(
      path.join(__dirname, "test-data", `processed-${userId}.json`),
      JSON.stringify(combinedData, null, 2),
    );

    return combinedData;
  } catch (error) {
    throw new Error(`Failed to process user data: ${error.message}`);
  }
}

/**
 * Fix mixed promises and callbacks
 * @returns {Promise} Promise that resolves when processing is complete
 */
async function fixMixedAsync() {
  try {
    // Implementation goes here
    const input = path.join(__dirname, "test-data", `input.txt`);
    const output = path.join(__dirname, "test-data", `output.txt`);

    await fs.mkdir(path.dirname(input), { recursive: true });
    await fs.writeFile(input, "Hello World!", { flag: "wx" }).catch((error) => {
      if (error.code !== "EEXIST") throw error;
    });

    const rawData = await fs.readFile(input, "utf-8");
    const data = rawData.toUpperCase();

    await fs.writeFile(output, data);
    console.log("File written successfully");

    const verifyData = await fs.readFile(output, "utf-8");
    console.log("Verification completed");
    console.log("Data length:", verifyData.length);
    return verifyData;
  } catch (error) {
    throw new Error(`Failed to process data: ${error.message}`);
  }
}

/**
 * Demonstrate all event loop phases
 * @returns {Promise} Promise that resolves when demonstration is complete
 */
async function demonstrateEventLoop() {
  return new Promise((resolve) => {
    const stream = fsCallback.createReadStream(__filename);

    logWithPhase("1", "sync");

    setTimeout(() => {
      logWithPhase("3", "Timers");
    }, 0);

    fsCallback.readFile("task-01.txt", () => {
      logWithPhase("4", "Poll");
      setTimeout(() => {
        logWithPhase("8", "Timers");
        resolve();
      });
    });

    const prom = new Promise((resolve1) => {
      resolve1(5);
    });

    stream.on("close", () => {
      logWithPhase("9", "Close");
    });

    setImmediate(() => {
      logWithPhase("5", "Check");
      prom.then(() => {
        logWithPhase("7", "Microtask");
      });
      process.nextTick(() => {
        logWithPhase("6", "Microtask");
      });
    });

    logWithPhase("2", "sync");

    stream.destroy();
  });
}
/**
 * Create test files for debugging exercises
 */
async function createTestFiles() {
  const testData = {
    "user-123.json": {
      id: 123,
      name: "John Doe",
      email: "john@example.com",
    },
    "preferences-123.json": {
      theme: "dark",
      language: "en",
      notifications: true,
    },
    "activity-123.json": {
      lastLogin: "2025-01-01",
      sessionsCount: 42,
      totalTime: 3600,
    },
    "input.txt": "Hello World! This is test data for processing.",
    "file1.txt": "Content of file 1",
    "file2.txt": "Content of file 2",
    "file3.txt": "Content of file 3",
  };

  try {
    // Implementation goes here
    const absolutePath = path.join(__dirname, "test-data", "created-files");
    console.log("+++++++++++++++++++++++++++++++ " + absolutePath);
    fs.mkdir(absolutePath, { recursive: true });
    for (const [key, value] of Object.entries(testData)) {
      if (key.endsWith(".json") && typeof value === "object") {
        await fs.writeFile(path.join(absolutePath, key), JSON.stringify(value, null, 2));
      } else if (key.endsWith(".txt") && typeof value === "string") {
        await fs.writeFile(path.join(absolutePath, key), value);
      } else throw new Error("Incorrect filename");
    }
  } catch (error) {
    console.error("Failed to create test files:", error.message);
  }
}

/**
 * Helper function to log with timestamps
 * @param {string} message - Message to log
 * @param {string} phase - Event loop phase
 */
function logWithPhase(message, phase = "unknown") {
  const now = new Date();
  let color = "white";
  let info = "";
  const analysis = analyzeEventLoop();
  switch (phase.toLowerCase()) {
    case "sync":
      color = "white";
      info = analysis.explanations[0];
      break;
    case "microtask":
      color = "magenta";
      info = analysis.explanations[1];
      break;
    case "timers":
      color = "red";
      info = analysis.explanations[2];
      break;
    case "pending":
      color = "cyan";
      info = analysis.explanations[3];
      break;
    case "idle":
      color = "yellow";
      info = analysis.explanations[4];
      break;
    case "poll":
      color = "green";
      info = analysis.explanations[5];
      break;
    case "check":
      color = "blue";
      info = analysis.explanations[6];
      break;
    case "close":
      color = "gray";
      info = analysis.explanations[7];
      break;
    default:
      info = "incorrect data";
  }
  console.log(
    util.styleText(color, `[${phase}]`.padEnd(11) + `${message} - ${info}`.padEnd(80) + `\t\t${now.toISOString()}`),
  );
  return `[${phase}] ${message} - ${info} ${now.toISOString()}`;
}

async function visualMacrotask(event, microtasks = 0) {
  let output = `[${event.phase}]`;
  let color = event.status ? "yellow" : "gray";
  for (let a = 0; a < microtasks; a++) output += " [MICROTASK]";
  for (let a = 0; a < event.macrotasks; a++) output += " -Macrotask-";
  console.log(util.styleText(color, output));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function visualDiagramEventLoop({ cycles = 100, delayMs = 300 } = {}) {
  const eventArray = [
    { status: true, phase: "Sync code", macrotasks: 2 },
    { status: false, phase: "Timers", macrotasks: 1 },
    { status: false, phase: "Pending", macrotasks: 0 },
    { status: false, phase: "Idle", macrotasks: 0 },
    { status: false, phase: "Poll", macrotasks: 2 },
    { status: false, phase: "Check", macrotasks: 4 },
    { status: false, phase: "Close", macrotasks: 2 },
  ];

  let activeIndex = 0;
  let microtaskCounter = 2;

  for (let step = 0; step < cycles; step++) {
    const current = eventArray[activeIndex];

    if (microtaskCounter > 0) {
      microtaskCounter--;
    } else if (current.macrotasks > 0) {
      current.macrotasks--;
      const newMacrotask = (Math.random() * 100).toFixed() % (eventArray.length - 1);
      if (newMacrotask != current && newMacrotask !== 0 && newMacrotask !== 2 && newMacrotask !== 3) {
        eventArray[newMacrotask].macrotasks++;
      }
    } else {
      current.status = false;
      activeIndex = activeIndex + 1 < eventArray.length ? activeIndex + 1 : 1;
      eventArray[activeIndex].status = true;
      microtaskCounter = (Math.random() * 100).toFixed() % 4;
    }

    for (let a = 0; a < eventArray.length; a++) {
      const isCurrent = a === activeIndex;
      await visualMacrotask(eventArray[a], isCurrent ? microtaskCounter : 0);
    }

    await sleep(delayMs);

    if (step < cycles - 1 && process.stdout.isTTY) {
      readline.cursorTo(process.stdout, 0);
      readline.moveCursor(process.stdout, 0, -eventArray.length);
      readline.clearScreenDown(process.stdout);
    }
  }
}
// Export functions and data
module.exports = {
  analyzeEventLoop,
  predictExecutionOrder,
  fixRaceCondition,
  fixCallbackHell,
  fixMixedAsync,
  demonstrateEventLoop,
  createTestFiles,
  logWithPhase,
};

// Example usage (for testing):
const isReadyToTest = true;

if (isReadyToTest) {
  async function runExamples() {
    console.log("🔄 Starting Event Loop Analysis Examples...\n");

    // Create test files
    await createTestFiles();

    // Demonstrate event loop
    console.log("=== Event Loop Demonstration ===");
    await demonstrateEventLoop();

    // Analyze execution order
    console.log("\n=== Execution Order Analysis ===");
    const analysis = analyzeEventLoop();
    console.log("Analysis:", analysis);

    // Fix broken code
    console.log("\n=== Fixing Broken Code ===");
    try {
      await fixRaceCondition();
      console.log("✅ Race condition fixed");

      await fixCallbackHell(123);
      console.log("✅ Callback hell converted");

      await fixMixedAsync();
      console.log("✅ Mixed async resolved");
    } catch (error) {
      console.error("❌ Error fixing code:", error.message);
    }
  }

  runExamples();
}

//visualDiagramEventLoop();
