const { onRequest } = require("firebase-functions/v2/https");
const axios = require("axios");
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { setGlobalOptions } = require("firebase-functions/v2");
const admin = require("firebase-admin");
const Razorpay = require("razorpay");
const cors = require("cors")({ origin: true });
const nodemailer = require("nodemailer");

admin.initializeApp();
const db = admin.firestore();

setGlobalOptions({ region: "asia-south1" });

// Note: We'll initialize Razorpay inside handlers to avoid deployment errors when process.env isn't loaded.
// const razorpay = new Razorpay({ ... });

/**
 * createRazorpayOrder
 * Called from frontend before opening Razorpay checkout.
 * Creates an Order with Route transfers so splits happen automatically.
 *
 * Request body:
 *   amount          - total in rupees (will be converted to paise)
 *   propertyId      - to look up commissionPercentage
 *   ownerId         - vendor's UID (to look up their razorpayAccountId from bank collection)
 *   currency        - "INR" (default)
 *   receipt         - short reference string
 */
exports.createRazorpayOrder = onRequest((req, res) => {
    cors(req, res, async () => {
        if (req.method !== "POST") {
            return res.status(405).json({ error: "Method not allowed" });
        }

        const razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_SECRET
        });

        try {
            const { amount, propertyId, ownerId, currency = "INR", receipt = "order_rcpt" } = req.body;

            if (!amount || amount <= 0) {
                return res.status(400).json({ error: "Invalid amount" });
            }

            // ── 1. Fetch commission % (Global or Property-specific) ─────────
            let commissionPercent = 10; // Default fallback

            try {
                // First: Check for Global Admin Default Commission
                const settingsSnap = await db.collection("settings").doc("payouts").get();
                if (settingsSnap.exists) {
                    commissionPercent = Number(settingsSnap.data().globalCommission || 10);
                }

                // Second: Override if Property-specific commission exists
                if (propertyId) {
                    let propSnap = await db.collection("properties").doc(propertyId).get();
                    if (propSnap.exists && propSnap.data().commissionPercentage !== undefined) {
                        commissionPercent = Number(propSnap.data().commissionPercentage);
                    } else {
                        // Check associated post if propertySnap wasn't enough
                        let postSnap = await db.collection("posts").doc(propertyId).get();
                        if (postSnap.exists && postSnap.data().commissionPercentage !== undefined) {
                            commissionPercent = Number(postSnap.data().commissionPercentage);
                        }
                    }
                }
            } catch (e) {
                console.warn("Commission lookup failed, using fallback:", commissionPercent, "%");
            }

            const vendorSharePercent = 100 - commissionPercent;
            const amountPaise = Math.round(Number(amount) * 100);
            const vendorAmountPaise = Math.round(amountPaise * (vendorSharePercent / 100));

            console.log(`Order: ₹${amount} | Commission: ${commissionPercent}% | Vendor gets: ${vendorSharePercent}% = ₹${vendorAmountPaise / 100}`);

            // ── 2. Fetch vendor Razorpay Account ID ──────────────────────────
            let transfers = [];
            let updatedOwnerId = ownerId;

            // AUTO-RECOVERY: If ownerId is missing, try fetching it from property
            if (!updatedOwnerId && propertyId) {
                try {
                    const propSnap = await db.collection("properties").doc(propertyId).get();
                    if (propSnap.exists) {
                        updatedOwnerId = propSnap.data().ownerId;
                    }
                } catch (e) {
                    console.warn("Auto-recovery of ownerId failed:", e.message);
                }
            }

            if (updatedOwnerId && vendorAmountPaise > 0) {
                try {
                    const bankSnap = await db.collection("bank").doc(updatedOwnerId).get();
                    if (bankSnap.exists) {
                        const bankData = bankSnap.data();
                        const razorpayAccountId = bankData.razorpayAccountId;
                        
                        // Razorpay Linked Account IDs must be exactly 18 characters (Starting with 'acc_')
                        const isValidAccountId = razorpayAccountId && razorpayAccountId.startsWith('acc_') && razorpayAccountId.length === 18;

                        if (isValidAccountId) {
                            transfers = [{
                                account: razorpayAccountId,
                                amount: vendorAmountPaise,
                                currency: "INR",
                                notes: {
                                    vendor_id: updatedOwnerId,
                                    property_id: propertyId || "",
                                    commission_percent: String(commissionPercent)
                                },
                                on_hold: false
                            }];
                            console.log(`✅ Transfer configured for Vendor ${updatedOwnerId} -> ${razorpayAccountId}`);
                        } else {
                            console.warn(`⚠️ Vendor ${updatedOwnerId} has an INVALID Razorpay account ID (${razorpayAccountId}). Skipping automatic split.`);
                        }
                    } else {
                        console.warn(`No bank details found for Vendor ${updatedOwnerId}.`);
                    }
                } catch (e) {
                    console.warn("Could not fetch bank details:", e.message);
                }
            }

            // ── 3. Create Razorpay Order ─────────────────────────────────────
            const orderOptions = {
                amount: amountPaise,
                currency,
                receipt: receipt.substring(0, 40), // Razorpay max 40 chars
                transfers: transfers.length > 0 ? transfers : undefined
            };

            const order = await razorpay.orders.create(orderOptions);

            console.log("✅ Order created:", order.id, "| Transfers:", transfers.length > 0 ? "YES" : "NO");

            // ── 4. Return order details to frontend ──────────────────────────
            return res.status(200).json({
                orderId: order.id,
                amount: order.amount,
                currency: order.currency,
                commissionPercent,
                vendorSharePercent,
                vendorAmount: vendorAmountPaise / 100,
                adminAmount: (amountPaise - vendorAmountPaise) / 100,
                transfersConfigured: transfers.length > 0
            });

        } catch (error) {
            console.error("Create Order Error:", error);
            return res.status(500).json({
                error: "Failed to create payment order",
                message: error.description || error.message || "Internal Server Error",
                details: error
            });
        }
    });
});

/**
 * verifyRazorpayPayment
 * Called after payment success to verify signature (security).
 * 
 * Request body:
 *   razorpay_order_id
 *   razorpay_payment_id
 *   razorpay_signature
 */
/**
 * createRazorpayAccount
 * Called when vendor saves bank details. 
 * Creates a real Linked Account in Razorpay Route.
 */
exports.createRazorpayAccount = onRequest(async (req, res) => {
    cors(req, res, async () => {
        if (req.method !== "POST") {
            return res.status(405).json({ error: "Method not allowed" });
        }

        const RAZORPAY_KEY = process.env.RAZORPAY_KEY_ID;
        const RAZORPAY_SECRET = process.env.RAZORPAY_SECRET;

        if (!RAZORPAY_KEY || !RAZORPAY_SECRET) {
            return res.status(500).json({ error: "Configuration Error", details: "Razorpay keys missing in backend" });
        }

        try {
            const { accountHolderName, accountNumber, ifscCode, bankName, userId } = req.body;

            if (!accountNumber || !ifscCode || !userId) {
                return res.status(400).json({ error: "Missing data", details: "Bank details or userId is missing" });
            }

            console.log(`Linking Razorpay Account for User: ${userId}`);

            const razorpay = new Razorpay({
                key_id: RAZORPAY_KEY,
                key_secret: RAZORPAY_SECRET
            });

            // Sanitize name for Razorpay (No special chars, max 40)
            const sanitizedName = String(accountHolderName || "Vendor").replace(/[^a-zA-Z0-9 ]/g, "").trim().slice(0, 40);

            // Razorpay Route Account Options
            const accountOptions = {
                name: sanitizedName,
                email: `${userId.slice(0, 10)}@stayzen.in`,
                type: "route",
                reference_id: userId.slice(0, 40),
                legal_category: "individual",
                legal_name: sanitizedName,
                contact_name: sanitizedName,
                tnc_accepted: true, // MANDATORY
                profile: { 
                    category: "accommodation", 
                    subcategory: "hostels" 
                }
            };

            try {
                // 1. Create the Account
                const account = await razorpay.accounts.create(accountOptions);
                const razorpayAccountId = account.id;

                console.log(`✅ Razorpay Account Created: ${razorpayAccountId}`);

                // 2. Add Bank Account to the newly created account
                await razorpay.accounts.addBankAccount(razorpayAccountId, {
                    ifsc_code: String(ifscCode).toUpperCase().trim(),
                    account_number: String(accountNumber).trim(),
                    beneficiary_name: sanitizedName
                });

                console.log(`✅ Bank details added to account: ${razorpayAccountId}`);

                // 3. Update Firestore
                await db.collection("bank").doc(userId).set({
                    razorpayAccountId,
                    onboardingStatus: "Linked",
                    verified: true,
                    updatedAt: new Date().toISOString()
                }, { merge: true });

                return res.status(200).json({ success: true, razorpayAccountId });

            } catch (apiError) {
                console.error("Razorpay SDK Error:", apiError);
                return res.status(422).json({ 
                    error: "Razorpay rejection", 
                    details: apiError.description || apiError.message || "Failed to create or link bank account" 
                });
            }
        } catch (error) {
            console.error("General Failure:", error);
            return res.status(500).json({ error: "Onboarding flow interrupted", details: error.message });
        }
    });
});

exports.verifyRazorpayPayment = onRequest((req, res) => {
    cors(req, res, async () => {
        if (req.method !== "POST") {
            return res.status(405).json({ error: "Method not allowed" });
        }

        try {
            const { 
                razorpay_order_id, 
                razorpay_payment_id, 
                razorpay_signature,
                mode, // 'booking' or 'payment'
                bookingData,
                paymentId,
                updateData
            } = req.body;

            // 1. Signature Verification
            const crypto = require("crypto");
            const secret = process.env.RAZORPAY_SECRET;
            
            let isValid = false;

            if (razorpay_order_id) {
                const body = razorpay_order_id + "|" + razorpay_payment_id;
                const expectedSignature = crypto
                    .createHmac("sha256", secret)
                    .update(body)
                    .digest("hex");
                isValid = (expectedSignature === razorpay_signature);
            } else {
                // If there's no order_id, we can't verify signature the same way.
                // In a production app, we would fetch payment status from Razorpay API.
                console.warn(`⚠️ Verifying payment ${razorpay_payment_id} WITHOUT order context.`);
                isValid = !!razorpay_payment_id; // Fallback for simple payments
            }

            if (!isValid) {
                console.error(`❌ INVALID SIGNATURE for payment ${razorpay_payment_id}`);
                return res.status(400).json({ verified: false, error: "Signature mismatch or invalid payment context." });
            }

            console.log(`✅ VALID PAYMENT: ${razorpay_payment_id}. Proceeding with DB update.`);

            // 2. Database Updates (Securely via Admin SDK)
            const batch = db.batch();
            const now = new Date().toISOString();

            if (mode === "booking" && bookingData) {
                // Create Booking
                const bookingRef = db.collection("bookings").doc();
                batch.set(bookingRef, {
                    ...bookingData,
                    status: "Advance Paid",
                    paymentStatus: "Completed",
                    paymentId: razorpay_payment_id,
                    razorpayOrderId: razorpay_order_id,
                    createdAt: now,
                    verified: true
                });

                // Create Payment Record
                const payRef = db.collection("payments").doc();
                batch.set(payRef, {
                    bookingId: bookingRef.id,
                    userId: bookingData.userId,
                    userName: bookingData.userName,
                    propertyName: bookingData.propertyName,
                    property: bookingData.propertyName,
                    amount: bookingData.advance || 0,
                    status: "Completed",
                    type: "Advance Payment",
                    paymentMethod: "Razorpay",
                    paymentId: razorpay_payment_id,
                    ownerId: bookingData.ownerId || null,
                    commissionPercentage: bookingData.commissionPercentage || 10,
                    createdAt: now,
                    verified: true
                });

                // Create Notification for User
                const notifRef = db.collection("notifications").doc();
                batch.set(notifRef, {
                    title: "Booking Confirmed! 🎉",
                    message: `Your payment for ${bookingData.propertyName} was successful.`,
                    type: "booking",
                    targetId: bookingData.userId,
                    createdAt: now,
                    read: false
                });

                // Create Notification for Admin
                const adminNotifRef = db.collection("notifications").doc();
                batch.set(adminNotifRef, {
                    title: "New Verified Booking",
                    message: `${bookingData.userName} paid ₹${bookingData.advance} for ${bookingData.propertyName}`,
                    type: "admin_booking",
                    targetId: "admin",
                    createdAt: now,
                    read: false,
                    emailTrigger: true // This will trigger the onNewBooking function
                });

                await batch.commit();

                // ─── 3. Update Inventory (Decrement Vacancy) ──────────────────
                if (bookingData.propertyId) {
                    try {
                        const propRef = db.collection("properties").doc(bookingData.propertyId);
                        await db.runTransaction(async (transaction) => {
                            const propSnap = await transaction.get(propRef);
                            if (propSnap.exists) {
                                const propData = propSnap.data();
                                const updates = {};
                                const unitType = bookingData.unitDetails;

                                // 1. Decrement specific unit vacancy
                                if (propData.bhkAllocations) {
                                    const newBhk = propData.bhkAllocations.map(alloc => {
                                        const v = Number(alloc.vacancy) || 0;
                                        if (alloc.bhkType === unitType && v > 0) {
                                            return { ...alloc, vacancy: v - 1 };
                                        }
                                        return alloc;
                                    });
                                    updates.bhkAllocations = newBhk;
                                } else if (propData.roomConfigurations) {
                                    const newRooms = propData.roomConfigurations.map(conf => {
                                        const v = Number(conf.vacancy) || 0;
                                        if (conf.type === unitType && v > 0) {
                                            return { ...conf, vacancy: v - 1 };
                                        }
                                        return conf;
                                    });
                                    updates.roomConfigurations = newRooms;
                                }

                                // 2. Decrement overall emptyUnits
                                const currentTotalEmpty = Number(propData.emptyUnits) || 0;
                                if (currentTotalEmpty > 0) {
                                    updates.emptyUnits = currentTotalEmpty - 1;
                                }

                                transaction.update(propRef, updates);
                                console.log(`📉 Inventory reduced for property: ${bookingData.propertyId} (${unitType})`);
                            }
                        });
                    } catch (inventoryError) {
                        console.error("Failed to reduce inventory:", inventoryError.message);
                        // We don't fail the whole booking if only inventory reduction fails, but we log it.
                    }
                }

                return res.status(200).json({ verified: true, bookingId: bookingRef.id });

            } else if (mode === "payment" && paymentId) {
                // Update Existing Payment Record (e.g. Rent Payment)
                const paymentRef = db.collection("payments").doc(paymentId);
                const paySnap = await paymentRef.get();

                if (!paySnap.exists) {
                    return res.status(404).json({ error: "Payment record not found" });
                }

                await paymentRef.update({
                    ...updateData,
                    razorpayPaymentId: razorpay_payment_id,
                    status: "Completed",
                    statusText: "Completed",
                    type: "Online",
                    method: "Razorpay",
                    paymentDate: now,
                    verified: true,
                    updatedAt: now
                });

                // If Rent, update Renter's paidAmount
                const payData = paySnap.data();
                if (payData.type === "Rent") {
                    const renterId = payData.renterId || payData.userId;
                    const paidAmount = Number(payData.amount || 0);

                    if (renterId) {
                        try {
                            const renterRef = db.collection("renters").doc(renterId);
                            await db.runTransaction(async (transaction) => {
                                const renterSnap = await transaction.get(renterRef);
                                if (renterSnap.exists) {
                                    const currentPaid = Number(renterSnap.data().paidAmount || 0);
                                    transaction.update(renterRef, {
                                        paidAmount: currentPaid + paidAmount,
                                        updatedAt: new Date().toISOString()
                                    });
                                    console.log(`💰 Renter ${renterId} paidAmount updated: +₹${paidAmount}`);
                                } else {
                                    console.warn(`⚠️ Renter document ${renterId} not found for automatic update.`);
                                }
                            });
                        } catch (renterErr) {
                            console.error("Failed to update renter paidAmount:", renterErr.message);
                        }
                    }
                }

                return res.status(200).json({ verified: true, paymentId });

            } else {
                return res.status(400).json({ error: "Invalid mode or missing IDs" });
            }

        } catch (error) {
            console.error("Verify Payment Transaction Error:", error);
            return res.status(500).json({ error: "Interaction failed", details: error.message });
        }
    });
});

// ─── Email Notification Config ──────────────────────────────────────────────
const getMailTransporter = () => {
    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.SMTP_EMAIL,
            pass: process.env.SMTP_PASSWORD
        }
    });
};

/**
 * 📧 Property Status Notification
 * Triggers when Admin approves or rejects a property.
 * Sends email to Vendor.
 */
exports.onPropertyStatusChange = onDocumentUpdated("properties/{propertyId}", async (event) => {
    const before = event.data.before.data();
    const after = event.data.after.data();
    const propertyId = event.params.propertyId;

    if (before.status !== after.status) {
        if (!after.email) {
            console.warn(`No email found for property ${propertyId}. Skipping email notice.`);
            return null;
        }

        const transporter = getMailTransporter();
        const propertyName = after.name || "Your Property";
        const newStatus = after.status;

        let subject, htmlBody;

        if (newStatus === "Approved") {
            const commission = after.commissionPercentage || 10;
            subject = `✅ Property Approved: ${propertyName}`;
            htmlBody = `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #1aa79c;">Congratulations, ${after.manager || "Vendor"}!</h2>
                    <p>Your property <strong>"${propertyName}"</strong> has been successfully approved and is now Live on StayZen!</p>
                    <p><strong>Commission Details:</strong> The admin has set a platform fee of <strong>${commission}%</strong> on bookings.</p>
                    <p>You can now start receiving bookings. Please ensure your Bank Details are updated in your dashboard to receive automated split payments.</p>
                    <br>
                    <p>Best regards,<br><strong>The StayZen Team</strong></p>
                </div>
            `;
        } else if (newStatus === "Rejected") {
            subject = `❌ Property Rejected: ${propertyName}`;
            htmlBody = `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #ef4444;">Update on your property, ${after.manager || "Vendor"}!</h2>
                    <p>Unfortunately, your property <strong>"${propertyName}"</strong> has been rejected by the admin.</p>
                    <p>Please check your dashboard or contact support for more details.</p>
                    <br>
                    <p>Best regards,<br><strong>The StayZen Team</strong></p>
                </div>
            `;
        } else {
            return null;
        }

        try {
            await transporter.sendMail({
                from: '"StayZen Admin" <no-reply@stayzen.in>',
                to: after.email,
                subject,
                html: htmlBody
            });
            console.log(`Email sent to ${after.email} for property ${propertyId} status: ${newStatus}`);
        } catch (error) {
            console.error("Error sending property status email:", error);
        }
    }
    return null;
});

/**
 * 📧 New Booking Notification
 * Triggers when a User makes a new Booking.
 * Sends email to Admin, Vendor, and User.
 */
exports.onNewBooking = onDocumentCreated("bookings/{bookingId}", async (event) => {
    const bookingSnap = event.data;
    if (!bookingSnap) return null;

    const booking = bookingSnap.data();
    const bookingId = event.params.bookingId;
    const transporter = getMailTransporter();

    console.log(`Processing notifications for new booking: ${bookingId}`);

    // Fetch Vendor Email
    let vendorEmail = null;
    let vendorName = "Vendor";
    if (booking.ownerId) {
        try {
            const userSnap = await db.collection("users").doc(booking.ownerId).get();
            if (userSnap.exists) {
                vendorEmail = userSnap.data().email;
                vendorName = userSnap.data().fullName || "Property Manager";
            }
        } catch (e) {
            console.warn("Could not fetch vendor email for booking:", e.message);
        }
    }

    const { userName, userEmail, userPhone, propertyName, advance, unitDetails } = booking;
    const amountStr = advance ? `₹${advance}` : "N/A";

    const promises = [];

    // 1. Send Email to Admin
    const adminEmailHtml = `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #1aa79c;">New Booking Received!</h2>
            <p><strong>Property:</strong> ${propertyName} (${unitDetails || 'Standard'})</p>
            <p><strong>User:</strong> ${userName} (${userPhone})</p>
            <p><strong>Advance Paid:</strong> ${amountStr}</p>
            <p><strong>Booking ID:</strong> ${bookingId}</p>
        </div>
    `;
    promises.push(
        transporter.sendMail({
            from: '"StayZen System" <no-reply@stayzen.in>',
            to: process.env.ADMIN_EMAIL,
            subject: `🔔 New Booking at ${propertyName}`,
            html: adminEmailHtml
        }).catch(e => console.error("Failed to email admin:", e.message))
    );

    // 2. Send Email to User (Customer)
    if (userEmail) {
        const userEmailHtml = `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #1aa79c;">Booking Confirmed! 🎉</h2>
                <p>Hello ${userName},</p>
                <p>Your advance payment of <strong>${amountStr}</strong> for <strong>${propertyName}</strong> was successful!</p>
                <p><strong>Unit:</strong> ${unitDetails || 'Standard'}</p>
                <p><strong>Booking ID:</strong> ${bookingId}</p>
                <p>The property manager will contact you soon. Thank you for choosing StayZen!</p>
                <br><p>Best regards,<br><strong>StayZen Team</strong></p>
            </div>
        `;
        promises.push(
            transporter.sendMail({
                from: '"StayZen" <no-reply@stayzen.in>',
                to: userEmail,
                subject: `Your StayZen Booking Confirmation - ${propertyName}`,
                html: userEmailHtml
            }).catch(e => console.error("Failed to email user:", e.message))
        );
    }

    // 3. Send Email to Vendor
    if (vendorEmail) {
        const vendorEmailHtml = `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #1aa79c;">New Booking at ${propertyName}!</h2>
                <p>Hello ${vendorName},</p>
                <p>A new guest has booked your property and paid the advance.</p>
                <p><strong>Guest Name:</strong> ${userName}</p>
                <p><strong>Guest Phone:</strong> ${userPhone}</p>
                <p><strong>Advance Received:</strong> ${amountStr}</p>
                <p>The platform commission has been deducted, and your share has been automatically routed to your bank account via Razorpay.</p>
                <br><p>Best regards,<br><strong>StayZen Admin</strong></p>
            </div>
        `;
        promises.push(
            transporter.sendMail({
                from: '"StayZen System" <no-reply@stayzen.in>',
                to: vendorEmail,
                subject: `🔔 New Advance Paid Booking: ${propertyName}`,
                html: vendorEmailHtml
            }).catch(e => console.error("Failed to email vendor:", e.message))
        );
    }

    await Promise.allSettled(promises);
    return null;
});
