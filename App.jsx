
import { useState } from "react";
import axios from "axios";
import "./App.css";

const API = "http://localhost:5000/api";

function App() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState("");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [ticket, setTicket] = useState({ subject: "", description: "", category: "General", priority: "Medium" });
  const [tickets, setTickets] = useState([]);
  const [message, setMessage] = useState("");

  const auth = { headers: { Authorization: `Bearer ${token}` } };

  async function submitAuth(e) {
    e.preventDefault();
    try {
      const result = await axios.post(`${API}/auth/${mode}`, form);
      if (mode === "register") {
        setMessage("Registration successful. Please login.");
        setMode("login");
      } else {
        setToken(result.data.token);
        setUser(result.data.user);
        setMessage("Welcome to HelpDesk Pro!");
        loadTickets(result.data.token);
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Something went wrong");
    }
  }

  async function loadTickets(currentToken = token) {
    try {
      const result = await axios.get(`${API}/tickets`, {
        headers: { Authorization: `Bearer ${currentToken}` }
      });
      setTickets(result.data);
    } catch (err) {
      setMessage(err.response?.data?.message || "Could not load tickets");
    }
  }

  async function createTicket(e) {
    e.preventDefault();
    try {
      await axios.post(`${API}/tickets`, ticket, auth);
      setMessage("Ticket created successfully!");
      setTicket({ subject: "", description: "", category: "General", priority: "Medium" });
      loadTickets();
    } catch (err) {
      setMessage(err.response?.data?.message || "Ticket creation failed");
    }
  }

  function logout() {
    setUser(null);
    setToken("");
    setTickets([]);
    setMessage("Logged out");
  }

  return (
    <main className="app">
      <header><h1>HelpDesk Pro</h1><p>Customer Support Ticket Management</p></header>
      {message && <p className="message">{message}</p>}

      {!user ? (
        <section className="panel">
          <h2>{mode === "login" ? "Login" : "Create Account"}</h2>
          <form onSubmit={submitAuth}>
            {mode === "register" && <input placeholder="Full name" required value={form.name} onChange={e => setForm({...form, name:e.target.value})}/>}
            <input type="email" placeholder="Email" required value={form.email} onChange={e => setForm({...form, email:e.target.value})}/>
            <input type="password" placeholder="Password" required value={form.password} onChange={e => setForm({...form, password:e.target.value})}/>
            <button>{mode === "login" ? "Login" : "Register"}</button>
          </form>
          <p onClick={() => setMode(mode === "login" ? "register" : "login")} className="switch">
            {mode === "login" ? "New user? Register" : "Already registered? Login"}
          </p>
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
              <input placeholder="Ticket subject" required value={ticket.subject} onChange={e => setTicket({...ticket, subject:e.target.value})}/>
              <textarea placeholder="Describe your issue" required value={ticket.description} onChange={e => setTicket({...ticket, description:e.target.value})}/>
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
            <button onClick={() => loadTickets()}>Refresh Tickets</button>
            {tickets.map(t => <article className="ticket" key={t._id}>
              <h3>{t.subject}</h3>
              <p>{t.description}</p>
              <p>Priority: {t.priority} | Status: {t.status}</p>
            </article>)}
            {tickets.length === 0 && <p>No tickets yet. Create your first ticket.</p>}
          </section>
        </>
      )}
    </main>
  );
}

export default App;