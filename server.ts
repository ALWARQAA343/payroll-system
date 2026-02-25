import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("payroll.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    basic_salary REAL DEFAULT 0,
    commission_pct REAL DEFAULT 0,
    start_date TEXT
  );

  CREATE TABLE IF NOT EXISTS income (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_name TEXT,
    amount REAL,
    date TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS advances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER,
    amount REAL,
    date TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(staff_id) REFERENCES staff(id)
  );

  CREATE TABLE IF NOT EXISTS fines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER,
    amount REAL,
    date TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(staff_id) REFERENCES staff(id)
  );

  CREATE TABLE IF NOT EXISTS payment_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER,
    amount REAL,
    month TEXT,
    year INTEGER,
    date TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(staff_id) REFERENCES staff(id)
  );
`);

// Seed initial staff
const staffCount = db.prepare("SELECT COUNT(*) as count FROM staff").get() as { count: number };
if (staffCount.count > 0) {
  // Clear all existing data to start fresh as requested
  db.exec("DELETE FROM advances");
  db.exec("DELETE FROM fines");
  db.exec("DELETE FROM income");
  db.exec("DELETE FROM payment_history");
  db.exec("DELETE FROM staff");
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/payroll", (req, res) => {
    const { month, year } = req.query;
    const currentMonth = month ? month.toString().padStart(2, '0') : new Date().toISOString().split('-')[1];
    const currentYear = year ? year.toString() : new Date().getFullYear().toString();

    const staff = db.prepare("SELECT * FROM staff").all();
    const payrollData = staff.map((s: any) => {
      // Check if already paid for this period
      const payment = db.prepare(`
        SELECT amount FROM payment_history 
        WHERE staff_id = ? 
        AND month = ? 
        AND year = ?
      `).get(s.id, new Date(currentYear + '-' + currentMonth + '-01').toLocaleString('default', { month: 'long' }), currentYear) as { amount: number };

      const isPaid = !!payment;
      const paidAmount = payment?.amount || 0;

      // Filter income by month and year
      const incomeSum = db.prepare(`
        SELECT SUM(amount) as total FROM income 
        WHERE staff_name = ? 
        AND strftime('%m', date) = ? 
        AND strftime('%Y', date) = ?
      `).get(s.name, currentMonth, currentYear) as { total: number };
      
      const earnedCommission = (incomeSum.total || 0) * s.commission_pct;
      
      // Filter advances by month and year
      const advancesSum = db.prepare(`
        SELECT SUM(amount) as total FROM advances 
        WHERE staff_id = ? 
        AND strftime('%m', date) = ? 
        AND strftime('%Y', date) = ?
      `).get(s.id, currentMonth, currentYear) as { total: number };
      
      // Filter fines by month and year
      const finesSum = db.prepare(`
        SELECT SUM(amount) as total FROM fines 
        WHERE staff_id = ? 
        AND strftime('%m', date) = ? 
        AND strftime('%Y', date) = ?
      `).get(s.id, currentMonth, currentYear) as { total: number };
      
      const totalAdvances = advancesSum.total || 0;
      const totalFines = finesSum.total || 0;
      const netPayable = isPaid ? 0 : (s.basic_salary + earnedCommission) - (totalAdvances + totalFines);

      return {
        ...s,
        earnedCommission,
        totalAdvances,
        totalFines,
        netPayable,
        isPaid,
        paidAmount
      };
    });
    res.json(payrollData);
  });

  app.post("/api/advances", (req, res) => {
    const { staffId, amount, date } = req.body;
    if (!staffId || !amount) return res.status(400).json({ error: "Missing data" });
    const advanceDate = date || new Date().toISOString();
    db.prepare("INSERT INTO advances (staff_id, amount, date) VALUES (?, ?, ?)").run(staffId, amount, advanceDate);
    res.json({ success: true });
  });

  app.delete("/api/staff/:id", (req, res) => {
    const { id } = req.params;
    try {
      // Delete related records first to maintain integrity
      db.prepare("DELETE FROM advances WHERE staff_id = ?").run(id);
      db.prepare("DELETE FROM fines WHERE staff_id = ?").run(id);
      db.prepare("DELETE FROM payment_history WHERE staff_id = ?").run(id);
      db.prepare("DELETE FROM staff WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed to delete staff" });
    }
  });

  app.post("/api/fines", (req, res) => {
    const { staffId, amount } = req.body;
    if (!staffId || !amount) return res.status(400).json({ error: "Missing data" });
    db.prepare("INSERT INTO fines (staff_id, amount) VALUES (?, ?)").run(staffId, amount);
    res.json({ success: true });
  });

  app.post("/api/income", (req, res) => {
    const { staffName, amount } = req.body;
    if (!staffName || !amount) return res.status(400).json({ error: "Missing data" });
    db.prepare("INSERT INTO income (staff_name, amount) VALUES (?, ?)").run(staffName, amount);
    res.json({ success: true });
  });

  app.post("/api/pay-salary", (req, res) => {
    const { staffId, amount, month, year } = req.body;
    if (!staffId || !amount) return res.status(400).json({ error: "Missing data" });
    
    const now = new Date();
    const payMonth = month || now.toLocaleString('default', { month: 'long' });
    const payYear = year || now.getFullYear();

    // Record payment
    db.prepare("INSERT INTO payment_history (staff_id, amount, month, year) VALUES (?, ?, ?, ?)").run(staffId, amount, payMonth, payYear);
    
    res.json({ success: true });
  });

  app.get("/api/history", (req, res) => {
    const history = db.prepare(`
      SELECT ph.*, s.name as staff_name 
      FROM payment_history ph 
      JOIN staff s ON ph.staff_id = s.id 
      ORDER BY ph.date DESC
    `).all();
    res.json(history);
  });

  app.post("/api/staff", (req, res) => {
    const { name, basic_salary, commission_pct, start_date } = req.body;
    if (!name || basic_salary === undefined || commission_pct === undefined) {
      return res.status(400).json({ error: "Missing data" });
    }
    try {
      db.prepare("INSERT INTO staff (name, basic_salary, commission_pct, start_date) VALUES (?, ?, ?, ?)").run(name, basic_salary, commission_pct, start_date || new Date().toISOString().split('T')[0]);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Staff name must be unique" });
    }
  });

  app.patch("/api/staff/:id", (req, res) => {
    const { id } = req.params;
    const { basic_salary, commission_pct } = req.body;
    
    if (basic_salary !== undefined) {
      db.prepare("UPDATE staff SET basic_salary = ? WHERE id = ?").run(basic_salary, id);
    }
    
    if (commission_pct !== undefined) {
      db.prepare("UPDATE staff SET commission_pct = ? WHERE id = ?").run(commission_pct, id);
    }
    
    res.json({ success: true });
  });

  app.get("/api/export", (req, res) => {
    const history = db.prepare(`
      SELECT 
        ph.date as payment_date,
        s.name as staff_name,
        ph.month,
        ph.year,
        ph.amount as net_payable
      FROM payment_history ph
      JOIN staff s ON ph.staff_id = s.id
      ORDER BY ph.date DESC
    `).all();
    res.json(history);
  });

  app.get("/api/stats", (req, res) => {
    const stats = db.prepare(`
      SELECT month, year, SUM(amount) as total 
      FROM payment_history 
      GROUP BY month, year 
      ORDER BY year DESC, month DESC 
      LIMIT 12
    `).all();
    res.json(stats);
  });

  app.get("/api/records", (req, res) => {
    const advances = db.prepare("SELECT a.*, s.name as staff_name, 'advance' as type FROM advances a JOIN staff s ON a.staff_id = s.id").all();
    const fines = db.prepare("SELECT f.*, s.name as staff_name, 'fine' as type FROM fines f JOIN staff s ON f.staff_id = s.id").all();
    const income = db.prepare("SELECT *, 'income' as type FROM income").all();
    res.json({ advances, fines, income });
  });

  app.delete("/api/records/:type/:id", (req, res) => {
    const { type, id } = req.params;
    if (type === 'advance') db.prepare("DELETE FROM advances WHERE id = ?").run(id);
    else if (type === 'fine') db.prepare("DELETE FROM fines WHERE id = ?").run(id);
    else if (type === 'income') db.prepare("DELETE FROM income WHERE id = ?").run(id);
    res.json({ success: true });
  });

  app.get("/api/staff/:id/history", (req, res) => {
    const { id } = req.params;
    const history = db.prepare(`
      SELECT ph.* FROM payment_history ph 
      WHERE ph.staff_id = ? 
      ORDER BY ph.date DESC
    `).all(id);
    const advances = db.prepare("SELECT * FROM advances WHERE staff_id = ? ORDER BY date DESC").all(id);
    const fines = db.prepare("SELECT * FROM fines WHERE staff_id = ? ORDER BY date DESC").all(id);
    res.json({ history, advances, fines });
  });

  app.post("/api/reset", (req, res) => {
    // Clear all existing data
    db.exec("DELETE FROM advances");
    db.exec("DELETE FROM fines");
    db.exec("DELETE FROM income");
    db.exec("DELETE FROM payment_history");
    db.exec("DELETE FROM staff");
    
    res.json({ success: true, message: "System Reset Successful. All staff records removed." });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
