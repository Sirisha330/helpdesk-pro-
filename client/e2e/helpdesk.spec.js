import { expect, test } from "@playwright/test";

const apiUrl = "http://localhost:5000/api";

async function mockApi(page, initialTickets = []) {
  const state = {
    registrations: [],
    ticketCreations: [],
    tickets: initialTickets
  };

  await page.route(`${apiUrl}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = request.postDataJSON();

    if (url.pathname === "/api/auth/register" && request.method() === "POST") {
      state.registrations.push(body);
      await route.fulfill({
        status: 201,
        json: { message: "Registration successful" }
      });
      return;
    }

    if (url.pathname === "/api/auth/login" && request.method() === "POST") {
      if (body.email !== "customer@example.com" || body.password !== "password123") {
        await route.fulfill({
          status: 401,
          json: { message: "Invalid email or password" }
        });
        return;
      }

      await route.fulfill({
        status: 200,
        json: {
          message: "Login successful",
          token: "e2e-test-token",
          user: { id: "e2e-user", name: "Test Customer", email: body.email, role: "customer" }
        }
      });
      return;
    }

    if (url.pathname === "/api/tickets" && request.method() === "GET") {
      if (request.headers().authorization !== "Bearer e2e-test-token") {
        await route.fulfill({ status: 401, json: { message: "Please login first" } });
        return;
      }

      const pageNumber = Number(url.searchParams.get("page") || 1);
      const limit = Number(url.searchParams.get("limit") || 10);
      const total = state.tickets.length;
      const start = (pageNumber - 1) * limit;
      await route.fulfill({
        status: 200,
        json: {
          tickets: state.tickets.slice(start, start + limit),
          pagination: {
            page: pageNumber,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
          }
        }
      });
      return;
    }

    if (url.pathname === "/api/tickets" && request.method() === "POST") {
      if (request.headers().authorization !== "Bearer e2e-test-token") {
        await route.fulfill({ status: 401, json: { message: "Please login first" } });
        return;
      }

      state.ticketCreations.push(body);
      const ticket = {
        _id: `e2e-ticket-${state.ticketCreations.length}`,
        ...body,
        status: "Open"
      };
      state.tickets.unshift(ticket);
      await route.fulfill({ status: 201, json: ticket });
      return;
    }

    await route.fulfill({ status: 404, json: { message: "Unknown test API endpoint" } });
  });

  return state;
}

async function login(page) {
  await page.goto("/");
  await page.getByPlaceholder("Email").fill("customer@example.com");
  await page.getByPlaceholder("Password").fill("password123");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Test Customer" })).toBeVisible();
}

test("customer can register, log in, create a ticket, and see it in the list", async ({ page }) => {
  const state = await mockApi(page);

  await page.goto("/");
  await page.getByRole("button", { name: "New user? Register" }).click();
  await page.getByPlaceholder("Full name").fill("  Test Customer ");
  await page.getByPlaceholder("Email").fill("CUSTOMER@EXAMPLE.COM");
  await page.getByPlaceholder("Password").fill("password123");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(page.getByText("Registration successful. Please login.")).toBeVisible();
  expect(state.registrations[0]).toEqual({
    name: "Test Customer",
    email: "customer@example.com",
    password: "password123"
  });

  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByText("No tickets yet. Create your first ticket.")).toBeVisible();

  await page.getByPlaceholder("Ticket subject").fill("Cannot sign in");
  await page.getByPlaceholder("Describe your issue").fill("The sign-in page does not load.");
  await page.getByRole("button", { name: "Create Ticket" }).click();
  await expect(page.getByRole("heading", { name: "Cannot sign in" })).toBeVisible();
  await expect(page.getByText("Priority: Medium | Status: Open")).toBeVisible();
  expect(state.ticketCreations).toHaveLength(1);
});

test("customer can move between ticket pages", async ({ page }) => {
  const initialTickets = Array.from({ length: 12 }, (_, index) => ({
    _id: `ticket-${index + 1}`,
    subject: `Ticket ${String(12 - index).padStart(2, "0")}`,
    description: "Test ticket description",
    priority: "Medium",
    status: "Open"
  }));
  await mockApi(page, initialTickets);
  await login(page);

  await expect(page.getByRole("heading", { name: "Ticket 12" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ticket 02" })).not.toBeVisible();
  await expect(page.getByText("Page 1 of 2 (12 tickets)")).toBeVisible();

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Ticket 02" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ticket 12" })).not.toBeVisible();
  await expect(page.getByText("Page 2 of 2 (12 tickets)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("invalid registration password displays a validation error without an API call", async ({ page }) => {
  const state = await mockApi(page);

  await page.goto("/");
  await page.getByRole("button", { name: "New user? Register" }).click();
  await page.getByPlaceholder("Full name").fill("Test Customer");
  await page.getByPlaceholder("Email").fill("customer@example.com");
  await page.getByPlaceholder("Password").fill("😀".repeat(19));
  await page.getByRole("button", { name: "Register", exact: true }).click();

  await expect(page.getByText("Password must be 8 or more characters and no more than 72 bytes.")).toBeVisible();
  expect(state.registrations).toHaveLength(0);
});

test("whitespace-only ticket descriptions display a validation error", async ({ page }) => {
  const state = await mockApi(page);
  await login(page);

  await page.getByPlaceholder("Ticket subject").fill("Valid subject");
  await page.getByPlaceholder("Describe your issue").fill("          ");
  await page.getByRole("button", { name: "Create Ticket" }).click();

  await expect(page.getByText("Description must be between 10 and 5000 characters.")).toBeVisible();
  expect(state.ticketCreations).toHaveLength(0);
});
