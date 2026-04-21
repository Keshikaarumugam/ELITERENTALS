const API = 'http://localhost:3000/api';

// ==========================================
// Booking Logic
// ==========================================
async function initBookingPage() {
    const carId = localStorage.getItem('selectedCarId');
    if (!carId) {
        window.location.href = 'cars.html';
        return;
    }

    try {
        const res = await fetch(`${API}/cars/${carId}`);
        const car = await res.json();

        document.getElementById('carId').value = car.id;
        document.getElementById('pricePerDay').value = car.price_per_day;

        document.getElementById('selectedCarDetails').innerHTML = `
            <img src="${car.image_url}" class="selected-car-img" alt="${car.name}">
            <div>
                <h3 style="margin-bottom: 0.5rem">${car.name} ${car.model}</h3>
                <p style="color: var(--primary-color); font-weight: 600; font-size: 1.2rem;">
                    ₹${car.price_per_day} <span style="font-size: 0.9rem; color: var(--text-muted)">/day</span>
                </p>
            </div>
        `;

        // Date logic
        const startInput = document.getElementById('startDate');
        const endInput = document.getElementById('endDate');
        
        // Min date is today
        const today = new Date().toISOString().split('T')[0];
        startInput.min = today;
        endInput.min = today;

        startInput.addEventListener('change', calculatePrice);
        endInput.addEventListener('change', calculatePrice);

        document.getElementById('bookingForm').addEventListener('submit', submitBooking);

    } catch (err) {
        console.error(err);
    }
}

function calculatePrice() {
    const start = document.getElementById('startDate').value;
    const end = document.getElementById('endDate').value;
    const pricePerDay = parseFloat(document.getElementById('pricePerDay').value);
    const btn = document.getElementById('proceedPaymentBtn');

    if (start && end) {
        const startDate = new Date(start);
        const endDate = new Date(end);
        
        if (endDate < startDate) {
            document.getElementById('durationDays').textContent = 'Invalid Dates';
            document.getElementById('totalPrice').textContent = '₹0';
            btn.disabled = true;
            return;
        }

        // Calculate days (minimum 1 day)
        const diffTime = Math.abs(endDate - startDate);
        let diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays === 0) diffDays = 1;

        const total = diffDays * pricePerDay;

        document.getElementById('durationDays').textContent = `${diffDays} Day${diffDays > 1 ? 's' : ''}`;
        document.getElementById('totalPrice').textContent = `₹${total}`;
        btn.disabled = false;
        
        // Store for submission
        btn.dataset.total = total;
    }
}

async function submitBooking(e) {
    e.preventDefault();
    const user = JSON.parse(localStorage.getItem('user'));
    const carId = document.getElementById('carId').value;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const btn = document.getElementById('proceedPaymentBtn');
    const total_price = btn.dataset.total;
    const errorP = document.getElementById('bookingError');

    try {
        btn.disabled = true;
        btn.textContent = 'Processing...';

        const res = await fetch(`${API}/bookings`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                user_id: user.id,
                car_id: carId,
                start_date: startDate,
                end_date: endDate,
                total_price: parseFloat(total_price)
            })
        });

        const data = await res.json();

        if (res.ok) {
            localStorage.removeItem('selectedCarId');
            // Go directly to payment page with this booking ID
            localStorage.setItem('pendingPayment', JSON.stringify({ bookingId: data.id, amount: total_price }));
            window.location.href = 'payment.html';
        } else {
            errorP.textContent = data.error;
            btn.disabled = false;
            btn.textContent = 'Proceed to Payment';
        }
    } catch (err) {
        errorP.textContent = 'Server Error.';
        btn.disabled = false;
        btn.textContent = 'Proceed to Payment';
    }
}

// ==========================================
// Payment Logic
// ==========================================
function initPaymentPage() {
    const pendingPayment = JSON.parse(localStorage.getItem('pendingPayment'));
    if (!pendingPayment) {
        window.location.href = 'dashboard.html';
        return;
    }

    document.getElementById('payBookingId').value = pendingPayment.bookingId;
    document.getElementById('paymentAmount').textContent = `₹${pendingPayment.amount}`;

    // Handle dummy card inputs visibility
    const radios = document.querySelectorAll('input[name="paymentMethod"]');
    radios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            const cardDetails = document.getElementById('cardDetails');
            if (e.target.value === 'Card') {
                cardDetails.style.display = 'block';
            } else {
                cardDetails.style.display = 'none';
            }
        });
    });

    document.getElementById('paymentForm').addEventListener('submit', processPayment);
}

async function processPayment(e) {
    e.preventDefault();
    const booking_id = document.getElementById('payBookingId').value;
    const amount = JSON.parse(localStorage.getItem('pendingPayment')).amount;
    const payment_method = document.querySelector('input[name="paymentMethod"]:checked').value;
    const errorP = document.getElementById('paymentError');
    const btn = e.target.querySelector('button[type="submit"]');

    try {
        btn.disabled = true;
        btn.textContent = 'Processing...';

        // Simulate network delay
        setTimeout(async () => {
            const res = await fetch(`${API}/payments`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ booking_id, amount, payment_method })
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.removeItem('pendingPayment');
                document.getElementById('successModal').classList.add('active');
            } else {
                errorP.textContent = data.error;
                btn.disabled = false;
                btn.textContent = 'Pay Now';
            }
        }, 1500);
    } catch (err) {
        errorP.textContent = 'Server Error.';
        btn.disabled = false;
        btn.textContent = 'Pay Now';
    }
}

// ==========================================
// Return Logic
// ==========================================
function initReturnPage() {
    const returnData = JSON.parse(localStorage.getItem('returnBooking'));
    if (!returnData) {
        window.location.href = 'dashboard.html';
        return;
    }

    document.getElementById('returnBookingId').value = returnData.bookingId;
    document.getElementById('expectedEndDate').value = returnData.endDate;

    document.getElementById('returnCarDetails').innerHTML = `
        <div>
            <h3 style="margin-bottom: 0.5rem">Booking #${returnData.bookingId}</h3>
            <p style="color: var(--text-muted)">Expected Return: <strong style="color: white">${returnData.endDate}</strong></p>
        </div>
    `;

    const actualReturnInput = document.getElementById('actualReturnDate');
    const today = new Date().toISOString().split('T')[0];
    actualReturnInput.value = today; // Default to today
    
    // Automatically calculate fine on date change
    actualReturnInput.addEventListener('change', checkFine);
    checkFine(); // Check initially

    document.getElementById('returnForm').addEventListener('submit', processReturn);
}

function checkFine() {
    const expected = document.getElementById('expectedEndDate').value;
    const actual = document.getElementById('actualReturnDate').value;
    
    const expectedDate = new Date(expected);
    const actualDate = new Date(actual);

    const fineSummary = document.getElementById('fineSummary');
    
    if (actualDate > expectedDate) {
        const diffTime = Math.abs(actualDate - expectedDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        document.getElementById('extraDaysCount').textContent = diffDays;
        document.getElementById('fineAmount').textContent = 'Calculating...'; // Will be calculated on backend
        fineSummary.style.display = 'block';
    } else {
        fineSummary.style.display = 'none';
    }
}

async function processReturn(e) {
    e.preventDefault();
    const booking_id = document.getElementById('returnBookingId').value;
    const actual_return_date = document.getElementById('actualReturnDate').value;
    const errorP = document.getElementById('returnError');
    const btn = e.target.querySelector('button[type="submit"]');

    try {
        btn.disabled = true;
        btn.textContent = 'Processing...';

        const res = await fetch(`${API}/returns`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ booking_id, actual_return_date })
        });

        const data = await res.json();

        if (res.ok) {
            localStorage.removeItem('returnBooking');
            
            let successMsg = 'Car returned successfully with no extra charges.';
            if (data.extra_days > 0) {
                successMsg = `Car returned. Assessed late fine of ₹${data.fine_amount} for ${data.extra_days} extra days.`;
            }
            
            document.getElementById('returnSuccessMessage').textContent = successMsg;
            document.getElementById('returnSuccessModal').classList.add('active');
        } else {
            errorP.textContent = data.error;
            btn.disabled = false;
            btn.textContent = 'Confirm Return';
        }
    } catch (err) {
        errorP.textContent = 'Server Error.';
        btn.disabled = false;
        btn.textContent = 'Confirm Return';
    }
}
