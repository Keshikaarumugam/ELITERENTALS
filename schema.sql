CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    model TEXT NOT NULL,
    price_per_day REAL NOT NULL,
    is_available BOOLEAN DEFAULT 1,
    image_url TEXT
);

CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    car_id INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    total_price REAL NOT NULL,
    status TEXT DEFAULT 'Pending', -- Pending, Confirmed, Completed
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(car_id) REFERENCES cars(id)
);

CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    payment_method TEXT NOT NULL, -- Cash, UPI, Card
    status TEXT DEFAULT 'Success',
    payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(booking_id) REFERENCES bookings(id)
);

CREATE TABLE IF NOT EXISTS returns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_id INTEGER NOT NULL,
    actual_return_date TEXT NOT NULL,
    extra_days INTEGER DEFAULT 0,
    fine_amount REAL DEFAULT 0,
    FOREIGN KEY(booking_id) REFERENCES bookings(id)
);

-- Insert sample cars
INSERT OR IGNORE INTO cars (id, name, model, price_per_day, is_available, image_url) VALUES 
(1, 'Toyota', 'Innova', 2500, 1, 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=800&q=80'),
(2, 'Hyundai', 'Creta', 2000, 1, 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80'),
(3, 'Honda', 'City', 1800, 1, 'https://images.unsplash.com/photo-1542282088-fe8426682b8f?auto=format&fit=crop&w=800&q=80'),
(4, 'Mahindra', 'Thar', 3000, 0, 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=800&q=80');

-- Insert sample users
INSERT OR IGNORE INTO users (id, name, phone, email, password) VALUES 
(1, 'John Doe', '9876543210', 'john@test.com', 'password123'),
(2, 'Jane Smith', '9123456789', 'jane@test.com', 'password123');

-- Insert sample bookings
-- Booking 1: Completed booking (returned on time)
INSERT OR IGNORE INTO bookings (id, user_id, car_id, start_date, end_date, total_price, status) VALUES 
(1, 1, 1, '2023-10-01', '2023-10-05', 10000, 'Completed');

-- Booking 2: Confirmed booking (currently active, car 4 is unavailable)
INSERT OR IGNORE INTO bookings (id, user_id, car_id, start_date, end_date, total_price, status) VALUES 
(2, 2, 4, '2026-04-20', '2026-04-25', 15000, 'Confirmed');

-- Booking 3: Completed booking (returned late with fine)
INSERT OR IGNORE INTO bookings (id, user_id, car_id, start_date, end_date, total_price, status) VALUES 
(3, 1, 2, '2023-11-01', '2023-11-03', 4000, 'Completed');

-- Insert sample payments
INSERT OR IGNORE INTO payments (id, booking_id, amount, payment_method, status) VALUES 
(1, 1, 10000, 'Card', 'Success'),
(2, 2, 15000, 'UPI', 'Success'),
(3, 3, 4000, 'Cash', 'Success');

-- Insert sample returns
-- Return for Booking 1 (On time)
INSERT OR IGNORE INTO returns (id, booking_id, actual_return_date, extra_days, fine_amount) VALUES 
(1, 1, '2023-10-05', 0, 0);

-- Return for Booking 3 (2 days late)
INSERT OR IGNORE INTO returns (id, booking_id, actual_return_date, extra_days, fine_amount) VALUES 
(2, 3, '2023-11-05', 2, 4000);
