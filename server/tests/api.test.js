const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const { createServer } = require("node:http");
const jwt = require("jsonwebtoken");
const originalFrontendOrigin = process.env.FRONTEND_ORIGIN;
process.env.FRONTEND_ORIGIN = "https://frontend.test";
const app = require("../app");
const User = require("../models/User");
const Ticket = require("../models/Ticket");

const originalJwtSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = "test-only-jwt-secret";

const originalUserFindOne = User.findOne;
const originalUserCreate = User.create;
const originalTicketCreate = Ticket.create;
const originalTicketFind = Ticket.find;
const originalTicketCountDocuments = Ticket.countDocuments;
const originalTicketFindByIdAndUpdate = Ticket.findByIdAndUpdate;

const users = new Map();
let tickets;
let nextTicketId;
let ticketQueryFilters;
let server;
let baseUrl;

function makeUser({ id, name, email, password, role = "customer" }) {
  return {
    _id: id,
    name,
    email,
    role,
    comparePassword: async (candidate) => candidate === password
  };
}

async function request(path, { method = "GET", token, body, origin } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(origin ? { Origin: origin } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  return {
    status: response.status,
    data,
    allowOrigin: response.headers.get("access-control-allow-origin")
  };
}

async function login(email, password = "password") {
  const response = await request("/auth/login", {
    method: "POST",
    body: { email, password }
  });
  assert.equal(response.status, 200);
  return response.data.token;
}

before(async () => {
  users.set("customer@example.com", makeUser({
    id: "customer-id",
    name: "Test Customer",
    email: "customer@example.com",
    password: "password"
  }));
  users.set("admin@example.com", makeUser({
    id: "admin-id",
    name: "Test Admin",
    email: "admin@example.com",
    password: "password",
    role: "admin"
  }));

  User.findOne = async ({ email }) => users.get(email) || null;
  User.create = async ({ name, email, password }) => {
    const user = makeUser({
      id: `user-${users.size}`,
      name,
      email,
      password
    });
    users.set(email, user);
    return user;
  };

  Ticket.create = async (attributes) => {
    const ticket = { _id: `ticket-${nextTicketId++}`, ...attributes };
    tickets.push(ticket);
    return ticket;
  };
  Ticket.find = (filter) => {
    ticketQueryFilters.push(filter);
    const matchedTickets = filter.user
      ? tickets.filter((ticket) => ticket.user === filter.user)
      : tickets.slice();
    const options = { skip: 0, limit: Infinity };
    const query = {
      sort() {
        matchedTickets.sort((first, second) =>
          second.createdAt.getTime() - first.createdAt.getTime() ||
          second._id.localeCompare(first._id)
        );
        return this;
      },
      skip(value) {
        options.skip = value;
        return this;
      },
      limit(value) {
        options.limit = value;
        return this;
      },
      populate() {
        return this;
      },
      then(resolve, reject) {
        return Promise.resolve(matchedTickets.slice(options.skip, options.skip + options.limit))
          .then(resolve, reject);
      }
    };
    return query;
  };
  Ticket.countDocuments = async (filter) => filter.user
    ? tickets.filter((ticket) => ticket.user === filter.user).length
    : tickets.length;
  Ticket.findByIdAndUpdate = async (id, update) => {
    const ticket = tickets.find((item) => item._id === id);
    if (!ticket) return null;
    Object.assign(ticket, update);
    return ticket;
  };

  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(() => {
  tickets = [];
  nextTicketId = 1;
  ticketQueryFilters = [];
});

after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }

  User.findOne = originalUserFindOne;
  User.create = originalUserCreate;
  Ticket.create = originalTicketCreate;
  Ticket.find = originalTicketFind;
  Ticket.countDocuments = originalTicketCountDocuments;
  Ticket.findByIdAndUpdate = originalTicketFindByIdAndUpdate;

  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }

  if (originalFrontendOrigin === undefined) {
    delete process.env.FRONTEND_ORIGIN;
  } else {
    process.env.FRONTEND_ORIGIN = originalFrontendOrigin;
  }
});

test("health endpoint responds without connecting to MongoDB", async () => {
  const response = await request("/health");
  assert.equal(response.status, 200);
  assert.equal(response.data.success, true);

  const readiness = await request("/ready");
  assert.equal(readiness.status, 503);
  assert.equal(readiness.data.success, false);
  assert.equal(readiness.data.database, "disconnected");
});

test("CORS allows the configured frontend origin only", async () => {
  const allowed = await request("/health", { origin: "https://frontend.test" });
  const blocked = await request("/health", { origin: "https://other.example" });
  assert.equal(allowed.allowOrigin, "https://frontend.test");
  assert.equal(blocked.allowOrigin, null);
});

test("registration creates a customer and rejects missing fields", async () => {
  const invalid = await request("/auth/register", {
    method: "POST",
    body: { name: "", email: "new@example.com" }
  });
  assert.equal(invalid.status, 400);

  const response = await request("/auth/register", {
    method: "POST",
    body: { name: "New User", email: "new@example.com", password: "password" }
  });
  assert.equal(response.status, 201);
  assert.equal(response.data.user.name, "New User");
  assert.equal(response.data.user.email, "new@example.com");
  assert.equal(response.data.user.role, undefined);
});

test("registration rejects an email that already exists", async () => {
  const response = await request("/auth/register", {
    method: "POST",
    body: {
      name: "Duplicate",
      email: "customer@example.com",
      password: "password"
    }
  });
  assert.equal(response.status, 400);
});

test("registration trims names and normalizes email addresses", async () => {
  const response = await request("/auth/register", {
    method: "POST",
    body: { name: "  New Person ", email: " NORMALIZED@EXAMPLE.COM ", password: "password" }
  });

  assert.equal(response.status, 201);
  assert.equal(response.data.user.name, "New Person");
  assert.equal(response.data.user.email, "normalized@example.com");
});

test("registration rejects invalid emails and weak passwords", async () => {
  const invalidEmail = await request("/auth/register", {
    method: "POST",
    body: { name: "New Person", email: "not-an-email", password: "password" }
  });
  const weakPassword = await request("/auth/register", {
    method: "POST",
    body: { name: "New Person", email: "weak@example.com", password: "short" }
  });
  assert.equal(invalidEmail.status, 400);
  assert.equal(weakPassword.status, 400);
});

test("login issues a JWT that the auth middleware verifies", async () => {
  const token = await login("customer@example.com");
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(payload.id, "customer-id");
  assert.equal(payload.role, "customer");

  const response = await request("/tickets", { token });
  assert.equal(response.status, 200);
  assert.deepEqual(response.data.tickets, []);
  assert.equal(response.data.pagination.page, 1);
});

test("login rejects incorrect credentials", async () => {
  const response = await request("/auth/login", {
    method: "POST",
    body: { email: "customer@example.com", password: "wrong-password" }
  });
  assert.equal(response.status, 401);
});

test("ticket endpoints require a valid JWT", async () => {
  const missing = await request("/tickets");
  const invalid = await request("/tickets", { token: "not-a-valid-token" });
  assert.equal(missing.status, 401);
  assert.equal(invalid.status, 401);
});

test("ticket creation ignores client status and user values", async () => {
  const token = await login("customer@example.com");
  const response = await request("/tickets", {
    method: "POST",
    token,
    body: {
      subject: "Cannot sign in",
      description: "Login page fails",
      status: "Resolved",
      user: "admin-id"
    }
  });

  assert.equal(response.status, 201);
  assert.equal(response.data.status, "Open");
  assert.equal(response.data.user, "customer-id");
});

test("ticket creation validates and normalizes permitted fields", async () => {
  const token = await login("customer@example.com");
  const response = await request("/tickets", {
    method: "POST",
    token,
    body: {
      subject: "  Cannot sign in  ",
      description: "  Login page fails after submitting.  "
    }
  });

  assert.equal(response.status, 201);
  assert.equal(response.data.subject, "Cannot sign in");
  assert.equal(response.data.description, "Login page fails after submitting.");
  assert.equal(response.data.category, "General");
  assert.equal(response.data.priority, "Medium");
});

test("ticket creation rejects invalid lengths and unsupported choices", async () => {
  const token = await login("customer@example.com");
  const invalidLength = await request("/tickets", {
    method: "POST",
    token,
    body: { subject: "No", description: "Too short" }
  });
  const invalidChoice = await request("/tickets", {
    method: "POST",
    token,
    body: {
      subject: "A valid subject",
      description: "A sufficiently long description",
      priority: "Urgent"
    }
  });

  assert.equal(invalidLength.status, 400);
  assert.equal(invalidChoice.status, 400);
});

test("customers see only their tickets while admins see all tickets", async () => {
  tickets = [
    {
      _id: "ticket-customer",
      subject: "Customer issue",
      user: "customer-id",
      createdAt: new Date("2026-01-02")
    },
    {
      _id: "ticket-other",
      subject: "Other issue",
      user: "other-id",
      createdAt: new Date("2026-01-01")
    }
  ];

  const customerResponse = await request("/tickets", {
    token: await login("customer@example.com")
  });
  assert.equal(customerResponse.status, 200);
  assert.deepEqual(customerResponse.data.tickets.map((ticket) => ticket._id), ["ticket-customer"]);
  assert.deepEqual(ticketQueryFilters.at(-1), { user: "customer-id" });

  const adminResponse = await request("/tickets", {
    token: await login("admin@example.com")
  });
  assert.equal(adminResponse.status, 200);
  assert.equal(adminResponse.data.tickets.length, 2);
  assert.deepEqual(ticketQueryFilters.at(-1), {});
});

test("ticket listing paginates newest-first and returns metadata", async () => {
  tickets = Array.from({ length: 13 }, (_, index) => ({
    _id: `ticket-${String(index + 1).padStart(2, "0")}`,
    user: "customer-id",
    createdAt: new Date(Date.UTC(2026, 0, index + 1))
  }));
  const response = await request("/tickets?page=2&limit=5", {
    token: await login("customer@example.com")
  });

  assert.equal(response.status, 200);
  assert.deepEqual(
    response.data.tickets.map((ticket) => ticket._id),
    ["ticket-08", "ticket-07", "ticket-06", "ticket-05", "ticket-04"]
  );
  assert.deepEqual(response.data.pagination, {
    page: 2,
    limit: 5,
    total: 13,
    totalPages: 3
  });
});

test("ticket listing rejects invalid page and excessive page size", async () => {
  const token = await login("customer@example.com");
  const invalidPage = await request("/tickets?page=0", { token });
  const invalidLimit = await request("/tickets?limit=51", { token });
  assert.equal(invalidPage.status, 400);
  assert.equal(invalidLimit.status, 400);
});

test("only admins may update ticket status", async () => {
  tickets.push({
    _id: "ticket-1",
    status: "Open",
    user: "customer-id"
  });

  const customerResponse = await request("/tickets/ticket-1", {
    method: "PATCH",
    token: await login("customer@example.com"),
    body: { status: "Resolved" }
  });
  assert.equal(customerResponse.status, 403);
  assert.equal(tickets[0].status, "Open");

  const adminResponse = await request("/tickets/ticket-1", {
    method: "PATCH",
    token: await login("admin@example.com"),
    body: { status: "Resolved" }
  });
  assert.equal(adminResponse.status, 200);
  assert.equal(adminResponse.data.status, "Resolved");
});

test("ticket updates reject unsupported statuses", async () => {
  const response = await request("/tickets/ticket-1", {
    method: "PATCH",
    token: await login("admin@example.com"),
    body: { status: "Closed" }
  });
  assert.equal(response.status, 400);
});
