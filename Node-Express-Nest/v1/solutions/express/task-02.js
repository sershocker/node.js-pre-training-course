const express = require("express");

const roles = ["admin", "member", "guest"];

function validateQueryEnum(field, rangeArray, isRequired = true) {
  const error = `${field} must be '${rangeArray.join(`' or '`)}'`;

  return (req, res, next) => {
    const value = req.query?.[field];

    if (value === undefined) {
      if (!isRequired) {
        req.validated = { ...(req.validated || {}), [field]: null };
        return next();
      }
      return res.status(400).json({ success: false, error });
    }

    if (typeof value !== "string" || !rangeArray.includes(value)) {
      return res.status(400).json({ success: false, error });
    }

    req.validated = {
      ...(req.validated || {}),
      [field]: value,
    };

    next();
  };
}

function validateUserParams(req, res, next) {
  if (!/^\d+$/.test(req.params.id)) {
    res.status(400).json({ success: false, error: "id must be a positive number" });
    return;
  }

  const checkActive = validateQueryEnum("active", ["true", "false"]);
  const checkRole = validateQueryEnum("role", roles, false);

  checkActive(req, res, () => {
    if (res.headersSent) return;

    checkRole(req, res, () => {
      if (res.headersSent) return;

      req.validated = {
        ...req.validated,
        id: Number(req.params.id),
        active: req.validated.active === "true",
      };
      next();
    });
  });
}

function validateUserParamsWithErrorsArray(req, res, next) {
  const errors = [];
  if (!/^\d+$/.test(req.params.id)) {
    errors.push("id must be a positive number");
  }
  if (!["true", "false"].includes(req.query.active)) {
    errors.push("active must be 'true' or 'false'");
  }
  if (errors.length !== 0) {
    res.status(400).json({ success: false, error: JSON.stringify(errors) });
  } else {
    req.validated = {
      id: Number(req.params.id),
      active: req.query.active === "true",
    };
    next();
  }
}

function validateUsersPageLimit(req, res, next) {
  if (!/^\d+$/.test(req.query.page)) {
    res.status(400).json({ success: false, error: "page must be a positive number" });
    return;
  }
  if (!/^\d+$/.test(req.query.limit)) {
    res.status(400).json({ success: false, error: "limit must be a positive number" });
    return;
  }
  req.validated = {
    page: Number(req.query.page),
    limit: Number(req.query.limit),
  };
  next();
}

/**
 * Build and configure the Express app for this task.
 * @returns {import("express").Express}
 */
function createApp() {
  const app = express();

  app.get("/users/:id", validateUserParams, (req, res) => {
    const data = {
      id: req.validated.id,
      active: req.validated.active,
      role: req.validated.role,
    };
    const message = `User ${data.id} is ${data.active ? `active` : `inactive`}${data.role ? ` role is ${data.role}` : ""}`;

    res.json({ success: true, data, message });
  });
  //'users?page=2&limit=50'
  app.get("/users/", validateUsersPageLimit, (req, res) => {
    const data = {
      page: req.validated.page,
      limit: req.validated.limit,
    };
    const message = `Users page is ${data.page}, limit is ${data.limit}`;

    res.json({ success: true, data, message });
  });

  return app;
}

module.exports = { createApp, validateUserParams };

// If this file is run directly, start the server
if (require.main === module) {
  const app = createApp();
  const port = process.env.PORT || 4002;
  app.listen(port, () => {
    console.log("=== Params and Queries Server Started ===");
    console.log(`Server running on http://localhost:${port}`);
  });
}
