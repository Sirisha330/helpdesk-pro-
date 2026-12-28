const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const categories = new Set(["General", "Technical", "Billing", "Account"]);
const priorities = new Set(["Low", "Medium", "High"]);
const statuses = new Set(["Open", "In Progress", "Resolved"]);

const reject = (res, message) => res.status(400).json({ message });

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

const validateRegistration = (req, res, next) => {
  const { name, email, password } = req.body || {};
  if (!isObject(req.body)) return reject(res, "A JSON object is required");

  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (normalizedName.length < 2 || normalizedName.length > 80) {
    return reject(res, "Name must be between 2 and 80 characters");
  }
  if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
    return reject(res, "Enter a valid email address");
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return reject(res, "Password must be 8 or more characters and no more than 72 bytes");
  }

  req.body = { name: normalizedName, email: normalizedEmail, password };
  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  if (!isObject(req.body)) return reject(res, "A JSON object is required");

  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
    return reject(res, "Enter a valid email address");
  }
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return reject(res, "Enter a valid password");
  }

  req.body = { email: normalizedEmail, password };
  next();
};

const validateTicketCreation = (req, res, next) => {
  const { subject, description, category, priority } = req.body || {};
  if (!isObject(req.body)) return reject(res, "A JSON object is required");

  const normalizedSubject = typeof subject === "string" ? subject.trim() : "";
  const normalizedDescription = typeof description === "string" ? description.trim() : "";
  const normalizedCategory = category === undefined ? "General" : category;
  const normalizedPriority = priority === undefined ? "Medium" : priority;

  if (normalizedSubject.length < 3 || normalizedSubject.length > 120) {
    return reject(res, "Subject must be between 3 and 120 characters");
  }
  if (normalizedDescription.length < 10 || normalizedDescription.length > 5000) {
    return reject(res, "Description must be between 10 and 5000 characters");
  }
  if (!categories.has(normalizedCategory)) {
    return reject(res, "Choose a valid ticket category");
  }
  if (!priorities.has(normalizedPriority)) {
    return reject(res, "Choose a valid ticket priority");
  }

  req.body = {
    subject: normalizedSubject,
    description: normalizedDescription,
    category: normalizedCategory,
    priority: normalizedPriority
  };
  next();
};

const validateTicketUpdate = (req, res, next) => {
  const { status } = req.body || {};
  if (!isObject(req.body)) return reject(res, "A JSON object is required");
  if (!statuses.has(status)) return reject(res, "Choose a valid ticket status");

  req.body = { status };
  next();
};

const validateTicketPagination = (req, res, next) => {
  const parsePositiveInteger = (value, fallback) => {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;

    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : null;
  };

  const page = parsePositiveInteger(req.query.page, 1);
  const limit = parsePositiveInteger(req.query.limit, 10);

  if (page === null) return reject(res, "Page must be a positive integer");
  if (limit === null || limit > 50) {
    return reject(res, "Limit must be a positive integer no greater than 50");
  }

  req.pagination = { page, limit };
  next();
};

module.exports = {
  validateLogin,
  validateRegistration,
  validateTicketPagination,
  validateTicketCreation,
  validateTicketUpdate
};
