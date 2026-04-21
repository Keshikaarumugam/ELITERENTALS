const API_URL = 'http://localhost:3000/api';

// Check Auth State on load
document.addEventListener('DOMContentLoaded', () => {
    const user = JSON.parse(localStorage.getItem('user'));
    
    // Update Navigation
    const navLogin = document.getElementById('nav-login');
    const navLogout = document.getElementById('nav-logout');
    const navDashboard = document.getElementById('nav-dashboard');

    if (user) {
        if(navLogin) navLogin.style.display = 'none';
        if(navLogout) navLogout.style.display = 'inline-block';
        if(navDashboard) navDashboard.style.display = 'inline-block';
    } else {
        if(navLogin) navLogin.style.display = 'inline-block';
        if(navLogout) navLogout.style.display = 'none';
        if(navDashboard) navDashboard.style.display = 'none';
        
        // Redirect if on protected page
        const protectedPages = ['booking.html', 'payment.html', 'return.html', 'dashboard.html'];
        const currentPage = window.location.pathname.split('/').pop();
        if (protectedPages.includes(currentPage)) {
            window.location.href = 'login.html';
        }
    }

    if(navLogout) {
        navLogout.addEventListener('click', () => {
            localStorage.removeItem('user');
            window.location.href = 'index.html';
        });
    }

    // Bind Auth Forms
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('loginEmail').value;
            const password = document.getElementById('loginPassword').value;
            const errorP = document.getElementById('loginError');
            
            try {
                const res = await fetch(`${API_URL}/login`, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ email, password })
                });
                const data = await res.json();
                
                if (res.ok) {
                    localStorage.setItem('user', JSON.stringify(data));
                    window.location.href = 'cars.html';
                } else {
                    errorP.textContent = data.error;
                }
            } catch (err) {
                errorP.textContent = 'Server error. Is the backend running?';
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('regName').value;
            const phone = document.getElementById('regPhone').value;
            const email = document.getElementById('regEmail').value;
            const password = document.getElementById('regPassword').value;
            const errorP = document.getElementById('regError');

            try {
                const res = await fetch(`${API_URL}/register`, {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({ name, phone, email, password })
                });
                const data = await res.json();
                
                if (res.ok) {
                    localStorage.setItem('user', JSON.stringify(data));
                    window.location.href = 'cars.html';
                } else {
                    errorP.textContent = data.error;
                }
            } catch (err) {
                errorP.textContent = 'Server error.';
            }
        });
    }
});

// Load Cars
async function loadCars() {
    const grid = document.getElementById('carsGrid');
    if (!grid) return;

    try {
        const res = await fetch(`${API_URL}/cars`);
        const cars = await res.json();

        grid.innerHTML = '';
        cars.forEach(car => {
            const statusClass = car.is_available ? 'status-available' : 'status-booked';
            const statusText = car.is_available ? 'Available' : 'Booked';
            const actionBtn = car.is_available 
                ? `<button onclick="startBooking(${car.id})" class="btn btn-primary btn-full glow-effect">Book Now</button>`
                : `<button disabled class="btn btn-full">Not Available</button>`;

            grid.innerHTML += `
                <div class="glass-card car-card">
                    <div class="car-img" style="background-image: url('${car.image_url}')">
                        <span class="car-status ${statusClass}">${statusText}</span>
                    </div>
                    <div class="car-details">
                        <h3 class="car-title">${car.name} ${car.model}</h3>
                        <div class="car-price">₹${car.price_per_day}<span>/day</span></div>
                        ${actionBtn}
                    </div>
                </div>
            `;
        });
    } catch (err) {
        grid.innerHTML = '<p class="error-msg">Failed to load cars. Make sure server is running.</p>';
    }
}

function startBooking(carId) {
    localStorage.setItem('selectedCarId', carId);
    window.location.href = 'booking.html';
}

// Load Dashboard
async function loadDashboard() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) return;

    document.getElementById('userNameDisplay').textContent = user.name;

    // Load admin stats if user is admin (For demo, just show for everyone)
    document.getElementById('adminStats').style.display = 'grid';
    
    try {
        // Load stats
        const statsRes = await fetch(`${API_URL}/reports/dashboard`);
        const stats = await statsRes.json();
        
        document.getElementById('statTotalBookings').textContent = stats.totalBookings || 0;
        document.getElementById('statAvailableCars').textContent = stats.availableCars || 0;
        document.getElementById('statTotalRevenue').textContent = '₹' + (stats.totalRevenue || 0);

        // Load Bookings History
        const bookRes = await fetch(`${API_URL}/bookings/user/${user.id}`);
        const bookings = await bookRes.json();
        
        const tbody = document.getElementById('bookingsTableBody');
        tbody.innerHTML = '';
        
        if(bookings.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No bookings found</td></tr>';
            return;
        }

        bookings.forEach(b => {
            let actionHtml = '-';
            
            if (b.status === 'Pending') {
                actionHtml = `<button onclick="payNow(${b.id}, ${b.total_price})" class="btn btn-outline" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;">Pay</button>`;
            } else if (b.status === 'Confirmed') {
                actionHtml = `<button onclick="returnCar(${b.id}, '${b.end_date}')" class="btn btn-primary glow-effect" style="padding: 0.3rem 0.8rem; font-size: 0.8rem;">Return Car</button>`;
            } else if (b.status === 'Completed') {
                actionHtml = `<span style="color: var(--success)">✓ Returned</span>`;
            }

            let statusColor = b.status === 'Completed' ? 'var(--success)' : 
                              b.status === 'Confirmed' ? 'var(--primary-color)' : 'var(--text-muted)';

            tbody.innerHTML += `
                <tr>
                    <td><strong>${b.car_name} ${b.car_model}</strong></td>
                    <td>${b.start_date}</td>
                    <td>${b.end_date}</td>
                    <td>₹${b.total_price}</td>
                    <td style="color: ${statusColor}; font-weight: bold;">${b.status}</td>
                    <td>${actionHtml}</td>
                </tr>
            `;
        });
    } catch (err) {
        console.error(err);
    }
}

function payNow(bookingId, amount) {
    localStorage.setItem('pendingPayment', JSON.stringify({ bookingId, amount }));
    window.location.href = 'payment.html';
}

function returnCar(bookingId, endDate) {
    localStorage.setItem('returnBooking', JSON.stringify({ bookingId, endDate }));
    window.location.href = 'return.html';
}
