const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// 1. Customer Module (Auth)
// ==========================================

// Register
app.post('/api/register', (req, res) => {
    const { name, phone, email, password } = req.body;
    db.run(
        `INSERT INTO users (name, phone, email, password) VALUES (?, ?, ?, ?)`,
        [name, phone, email, password],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'Email already exists' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.json({ id: this.lastID, name, email });
        }
    );
});

// Login
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get(
        `SELECT id, name, email FROM users WHERE email = ? AND password = ?`,
        [email, password],
        (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(401).json({ error: 'Invalid credentials' });
            res.json(row);
        }
    );
});

// ==========================================
// 2. Car Management Module
// ==========================================

// Get all cars
app.get('/api/cars', (req, res) => {
    db.all(`SELECT * FROM cars`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get car by ID
app.get('/api/cars/:id', (req, res) => {
    db.get(`SELECT * FROM cars WHERE id = ?`, [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Car not found' });
        res.json(row);
    });
});

// ==========================================
// 3. Booking Module
// ==========================================

// Create booking
app.post('/api/bookings', (req, res) => {
    const { user_id, car_id, start_date, end_date, total_price } = req.body;
    
    // Check if car is available
    db.get(`SELECT is_available FROM cars WHERE id = ?`, [car_id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row || !row.is_available) return res.status(400).json({ error: 'Car is not available' });

        // Insert booking
        db.run(
            `INSERT INTO bookings (user_id, car_id, start_date, end_date, total_price, status) VALUES (?, ?, ?, ?, ?, 'Pending')`,
            [user_id, car_id, start_date, end_date, total_price],
            function (err) {
                if (err) return res.status(500).json({ error: err.message });
                
                // Mark car as unavailable
                db.run(`UPDATE cars SET is_available = 0 WHERE id = ?`, [car_id]);
                
                res.json({ id: this.lastID, message: 'Booking created successfully' });
            }
        );
    });
});

// Get bookings by user
app.get('/api/bookings/user/:userId', (req, res) => {
    const query = `
        SELECT b.*, c.name as car_name, c.model as car_model
        FROM bookings b
        JOIN cars c ON b.car_id = c.id
        WHERE b.user_id = ?
        ORDER BY b.id DESC
    `;
    db.all(query, [req.params.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// ==========================================
// 4. Payment Module
// ==========================================

// Process payment
app.post('/api/payments', (req, res) => {
    const { booking_id, amount, payment_method } = req.body;
    db.run(
        `INSERT INTO payments (booking_id, amount, payment_method) VALUES (?, ?, ?)`,
        [booking_id, amount, payment_method],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Update booking status
            db.run(`UPDATE bookings SET status = 'Confirmed' WHERE id = ?`, [booking_id]);
            
            res.json({ success: true, payment_id: this.lastID, message: 'Payment successful' });
        }
    );
});

// ==========================================
// 5. Return Module
// ==========================================

// Return car
app.post('/api/returns', (req, res) => {
    const { booking_id, actual_return_date } = req.body;

    db.get(`SELECT * FROM bookings WHERE id = ?`, [booking_id], (err, booking) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!booking) return res.status(404).json({ error: 'Booking not found' });
        if (booking.status === 'Completed') return res.status(400).json({ error: 'Car already returned' });

        // Calculate extra days and fine
        const expectedEnd = new Date(booking.end_date);
        const actualReturn = new Date(actual_return_date);
        
        let extra_days = 0;
        let fine_amount = 0;

        if (actualReturn > expectedEnd) {
            const diffTime = Math.abs(actualReturn - expectedEnd);
            extra_days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            // Get car price for fine calculation
            db.get(`SELECT price_per_day FROM cars WHERE id = ?`, [booking.car_id], (err, car) => {
                if (err) return res.status(500).json({ error: err.message });
                
                fine_amount = extra_days * car.price_per_day;
                
                completeReturn(booking.id, booking.car_id, actual_return_date, extra_days, fine_amount, res);
            });
        } else {
            completeReturn(booking.id, booking.car_id, actual_return_date, 0, 0, res);
        }
    });
});

function completeReturn(booking_id, car_id, return_date, extra_days, fine_amount, res) {
    db.run(
        `INSERT INTO returns (booking_id, actual_return_date, extra_days, fine_amount) VALUES (?, ?, ?, ?)`,
        [booking_id, return_date, extra_days, fine_amount],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Update booking status
            db.run(`UPDATE bookings SET status = 'Completed' WHERE id = ?`, [booking_id]);
            
            // Mark car as available
            db.run(`UPDATE cars SET is_available = 1 WHERE id = ?`, [car_id]);
            
            res.json({ success: true, extra_days, fine_amount, message: 'Car returned successfully' });
        }
    );
}

// ==========================================
// 6. Report Module
// ==========================================

// Dashboard stats
app.get('/api/reports/dashboard', (req, res) => {
    const stats = {};
    
    db.serialize(() => {
        db.get(`SELECT COUNT(*) as total FROM bookings`, (err, row) => {
            stats.totalBookings = row ? row.total : 0;
        });
        
        db.get(`SELECT COUNT(*) as available FROM cars WHERE is_available = 1`, (err, row) => {
            stats.availableCars = row ? row.available : 0;
        });

        db.get(`SELECT SUM(amount) as revenue FROM payments`, (err, row) => {
            stats.totalRevenue = row ? (row.revenue || 0) : 0;
        });

        // Add fine revenue
        db.get(`SELECT SUM(fine_amount) as fine_revenue FROM returns`, (err, row) => {
            stats.totalRevenue += row ? (row.fine_revenue || 0) : 0;
            res.json(stats);
        });
    });
});


// Start server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
