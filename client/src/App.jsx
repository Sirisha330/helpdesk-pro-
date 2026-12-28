
import { useState } from "react";
import axios from "axios";
import "./App.css";

const API = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/+$/, "");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const categories = ["General", "Technical", "Billing", "Account"];
const priorities = ["Low", "Medium", "High"];

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState("");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [ticket, setTicket] = useState({ subject: "", description: "", category: "General", priority: "Medium" });
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [message, setMessage] = useState("");

  const auth = { headers: { Authorization: `Bearer ${token}` } };

  async function submitAuth(e) {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const passwordBytes = new TextEncoder().encode(form.password).length;

    if (mode === "register" && (name.length < 2 || name.length > 80)) {
      setMessage("Name must be between 2 and 80 characters.");
      return;
    }
    if (email.length > 254 || !emailPattern.test(email)) {
      setMessage("Enter a valid email address.");
      return;
    }
    if (
      typeof form.password !== "string" ||
      passwordBytes > 72 ||
      (mode === "register" && form.password.length < 8) ||
      (mode === "login" && form.password.length === 0)
    ) {
      setMessage(mode === "register"
        ? "Password must be 8 or more characters and no more than 72 bytes."
        : "Enter a valid password.");
      return;
    }

    try {
      const payload = mode === "register"
        ? { name, email, password: form.password }
        : { email, password: form.password };
      const result = await axios.post(`${API}/auth/${mode}`, payload);
      if (mode === "register") {
        setMessage("Registration successful. Please login.");
        setMode("login");
      } else {
        setToken(result.data.token);
        setUser(result.data.user);
        setMessage("Welcome to HelpDesk Pro!");
        loadTickets(result.data.token, 1);
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Something went wrong");
    }
  }

  async function loadTickets(currentToken = token, page = pagination.page) {
    try {
      const result = await axios.get(`${API}/tickets`, {
        headers: { Authorization: `Bearer ${currentToken}` },
        params: { page, limit: pagination.limit }
      });
      setTickets(result.data.tickets);
      setPagination(result.data.pagination);
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not load tickets");
    }
  }

  async function createTicket(e) {
    e.preventDefault();
    const subject = ticket.subject.trim();
    const description = ticket.description.trim();

    if (subject.length < 3 || subject.length > 120) {
      setMessage("Subject must be between 3 and 120 characters.");
      return;
    }
    if (description.length < 10 || description.length > 5000) {
      setMessage("Description must be between 10 and 5000 characters.");
      return;
    }
    if (!categories.includes(ticket.category) || !priorities.includes(ticket.priority)) {
      setMessage("Choose a valid ticket category and priority.");
      return;
    }

    try {
      await axios.post(`${API}/tickets`, {
        subject,
        description,
        category: ticket.category,
        priority: ticket.priority
      }, auth);
      setMessage("Ticket created successfully!");
      setTicket({ subject: "", description: "", category: "General", priority: "Medium" });
      loadTickets(token, 1);
    } catch (err) {
      setMessage(err.response?.data?.message || "Ticket creation failed");
    }
  }

  function logout() {
    setUser(null);
    setToken("");
    setTickets([]);
    setPagination({ page: 1, limit: 10, total: 0, totalPages: 0 });
    setMessage("Logged out");
  }

  return (
    <main className="app">
      <header><h1>HelpDesk Pro</h1><p>Customer Support Ticket Management</p></header>
      {message && <p className="message" aria-live="polite">{message}</p>}

      {!user ? (
        <section className="panel">
          <h2>{mode === "login" ? "Login" : "Create Account"}</h2>
          <form onSubmit={submitAuth}>
            {mode === "register" && <input placeholder="Full name" autoComplete="name" minLength={2} maxLength={80} required value={form.name} onChange={e => setForm({...form, name:e.target.value})}/>}
            <input type="email" placeholder="Email" autoComplete="email" maxLength={254} required value={form.email} onChange={e => setForm({...form, email:e.target.value})}/>
            <input type="password" placeholder="Password" autoComplete={mode === "register" ? "new-password" : "current-password"} minLength={mode === "register" ? 8 : undefined} maxLength={72} required value={form.password} onChange={e => setForm({...form, password:e.target.value})}/>
            <button>{mode === "login" ? "Login" : "Register"}</button>
          </form>
          <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")} className="switch">
            {mode === "login" ? "New user? Register" : "Already registered? Login"}
          </button>
        </section>
      ) : (
        <>
          <section className="panel">
            <h2>Welcome, {user.name}</h2>
            <button className="logout" onClick={logout}>Logout</button>
          </section>
          <section className="panel">
            <h2>Create Support Ticket</h2>
            <form onSubmit={createTicket}>
              <input placeholder="Ticket subject" minLength={3} maxLength={120} required value={ticket.subject} onChange={e => setTicket({...ticket, subject:e.target.value})}/>
              <textarea placeholder="Describe your issue" minLength={10} maxLength={5000} required value={ticket.description} onChange={e => setTicket({...ticket, description:e.target.value})}/>
              <select value={ticket.category} onChange={e => setTicket({...ticket, category:e.target.value})}>
                <option>General</option><option>Technical</option><option>Billing</option><option>Account</option>
              </select>
              <select value={ticket.priority} onChange={e => setTicket({...ticket, priority:e.target.value})}>
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
              <button>Create Ticket</button>
            </form>
          </section>
          <section className="panel">
            <h2>My Support Tickets</h2>
            <button onClick={() => loadTickets(token, pagination.page)}>Refresh Tickets</button>
            {tickets.map(t => <article className="ticket" key={t._id}>
              <h3>{t.subject}</h3>
              <p>{t.description}</p>
              <p>Priority: {t.priority} | Status: {t.status}</p>
            </article>)}
            {tickets.length === 0 && <p>No tickets yet. Create your first ticket.</p>}
            <div className="pagination" aria-label="Ticket pages">
              <button
                type="button"
                onClick={() => loadTickets(token, pagination.page - 1)}
                disabled={pagination.page <= 1}
              >
                Previous
              </button>
              <span>
                Page {pagination.page} of {Math.max(pagination.totalPages, 1)} ({pagination.total} tickets)
              </span>
              <button
                type="button"
                onClick={() => loadTickets(token, pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
              >
                Next
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  );
}

export default App;