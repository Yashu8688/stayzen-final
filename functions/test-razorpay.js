require('dotenv').config();
const Razorpay = require('razorpay');
const rzp = new Razorpay({ key_id: "rzp_live_SWCJ0FNa7OeApM", key_secret: "GDwNSpBm3w6cfBi4YzTEL27i" });

rzp.accounts.create({
  email: "testvendor22@stayzen.in",
  phone: "9876543210",
  type: "route",
  legal_business_name: "Test Vendor",
  business_type: "individual",
  contact_name: "Test Vendor"
}).then(acc => console.log(acc)).catch(err => console.error(err));
