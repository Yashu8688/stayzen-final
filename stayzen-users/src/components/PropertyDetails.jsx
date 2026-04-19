import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    MapPin, Star, Wifi, Coffee, Wind, Shield,
    ChevronLeft, ChevronRight, Users, User, Briefcase, Calendar,
    Phone, CheckCircle2, Sparkles, ArrowRight, Zap, Bell, X,
    Home, Info, Contact, ShieldCheck, Heart, Share2, ArrowLeft, Layers, MessageSquare,
    Car, Droplets, ArrowUpDown
} from 'lucide-react';
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { getPropertyById, createBooking, notifyAdmin, toggleFavorite, subscribeToUserFavorites, findOrCreateChat, subscribeToMessages, sendMessage, getBankDetails, subscribeToUserBookings } from '../services/dataService';
import { auth, db } from '../firebase';
import './PropertyDetails.css';
import { Send } from 'lucide-react';

const PropertyDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [property, setProperty] = useState(null);
    const [loading, setLoading] = useState(true);
    const [currentImg, setCurrentImg] = useState(0);
    const [step, setStep] = useState(1);
    const [isFavorite, setIsFavorite] = useState(false);
    const [bookingData, setBookingData] = useState({
        name: auth.currentUser?.displayName || '',
        phone: '',
        moveInDate: new Date().toISOString().split('T')[0]
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showFullscreen, setShowFullscreen] = useState(false);
    const [viewerIndex, setViewerIndex] = useState(0);
    const [selectedUnit, setSelectedUnit] = useState(null);
    
    // Chat States
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [activeChat, setActiveChat] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');

    // States for error handling
    const [otpError, setOtpError] = useState('');
    const [hasBooked, setHasBooked] = useState(false);

    useEffect(() => {
        window.scrollTo(0, 0);
        const fetchProp = async () => {
            try {
                // Extract actual ID if the slug format (name--id) is used
                const realId = id.includes('--') ? id.split('--').pop() : id;
                console.log("Fetching property with ID:", realId);
                const data = await getPropertyById(realId);
                if (data) {
                    setProperty(data);
                    if (data.bhkAllocations && data.bhkAllocations.length > 0) {
                        setSelectedUnit({ type: 'bhk', data: data.bhkAllocations[0] });
                    } else if (data.roomConfigurations && data.roomConfigurations.length > 0) {
                        setSelectedUnit({ type: 'room', data: data.roomConfigurations[0] });
                    }
                }
                else navigate('/');
            } catch (err) {
                console.error(err);
                navigate('/');
            } finally {
                setLoading(false);
            }
        };
        fetchProp();

        if (auth.currentUser) {
            const unsub = subscribeToUserFavorites(auth.currentUser.uid, (favs) => {
                const realId = id.includes('--') ? id.split('--').pop() : id;
                setIsFavorite(favs.some(f => f.propertyId === realId));
            });
            return () => unsub();
        }
    }, [id, navigate]);

    // Check if user has already booked this property
    useEffect(() => {
        if (auth.currentUser && property) {
            const realId = id.includes('--') ? id.split('--').pop() : id;
            const unsub = subscribeToUserBookings(auth.currentUser.uid, (bookings) => {
                const alreadyBooked = bookings.some(b => 
                    (b.propertyId === realId || b.propertyId === property.id || b.propertyId === property.originalId) && 
                    (b.status !== 'Cancelled' && b.status !== 'Rejected')
                );
                setHasBooked(alreadyBooked);
            });
            return () => unsub();
        }
    }, [id, property]);

    useEffect(() => {
        if (step === 2) {
            setOtpError('');
        }
    }, [step]);

    useEffect(() => {
        setCurrentImg(0);
        setViewerIndex(0);
    }, [selectedUnit]);

    // Moved chat sub to top level hook to avoid conditional hook errors
    useEffect(() => {
        if (isChatOpen && activeChat) {
            const unsub = subscribeToMessages(activeChat, (data) => {
                setMessages(data);
            });
            return () => unsub();
        }
    }, [isChatOpen, activeChat]);

    if (loading) return (
        <div className="pd-loading">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }} className="pd-loader" />
        </div>
    );

    if (!property) return null;

    const unitImages = selectedUnit?.data?.imageUrls || selectedUnit?.data?.images || [];
    const mainImages = property.imageUrls || property.images || [];
    
    // Use unit-specific images if available, otherwise fallback to property images
    const images = (unitImages.length > 0) ? unitImages : mainImages;
    const selectedLabel = selectedUnit ? (selectedUnit.type === 'bhk' ? selectedUnit.data.bhkType : selectedUnit.data.type) : '';
    let rawTitle = property.name || 'Premium Property';
    
    if (selectedLabel) {
        // If property name starts with something like "2bhk - ", replace that part with current selection
        const prefixRegex = /^(\d+bhk|\d+x\s+sharing|sharing)\s*[-|@]\s*/i;
        if (prefixRegex.test(rawTitle)) {
            rawTitle = rawTitle.replace(prefixRegex, `${selectedLabel} - `);
        } else if (!rawTitle.toLowerCase().includes(selectedLabel.toLowerCase())) {
            rawTitle = `${selectedLabel} - ${rawTitle}`;
        }
    }

    const title = rawTitle.toLowerCase().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    const isRoom = property.type?.toLowerCase().includes('room') || property.propertyType === 'Room';
    let period = '';
    let displayRent = property.rent || 'Price on Request';

    if (selectedUnit) {
        if (selectedUnit.type === 'bhk') {
            displayRent = `₹${selectedUnit.data.pricePerUnit}`;
        } else {
            displayRent = `₹${selectedUnit.data.rentAmount}`;
        }
    }

    if (displayRent !== 'Price on Request') {
        const rt = (selectedUnit?.data?.rentType || property.rentType)?.toLowerCase();
        if (rt === 'daywise' || rt === 'daily' || property.dailyRent) period = '/day';
        else if (rt === 'weekly' || property.weeklyRent) period = '/wk';
        else period = '/mo';
    }

    const loadRazorpay = () => {
        return new Promise((resolve) => {
            if (window.Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.id = 'razorpay-sdk';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handleBooking = async () => {
        if (!auth.currentUser) {
            navigate('/auth', { state: { from: window.location.pathname } });
            return;
        }
        if (!bookingData.phone || bookingData.phone.length < 10) {
            alert("Please provide a valid 10-digit phone number.");
            return;
        }

        const rawAdvance = selectedUnit?.data?.advancePayment || property.advancePayment || '0';
        const advanceAmount = Number(String(rawAdvance).replace(/[^0-9.]/g, '')) || 0;
        if (advanceAmount <= 0) {
            alert("This property requires an advance payment to confirm the booking. Please contact support.");
            return;
        }

        setIsSubmitting(true);
        const res = await loadRazorpay();

        if (!res) {
            alert('Payment security module failed to load. Please refresh the page.');
            setIsSubmitting(false);
            return;
        }

        try {
            // ── STEP 1: Create order on backend (with Route transfers) ────────
            const CREATE_ORDER_URL = import.meta.env.VITE_API_BASE_URL || "https://asia-south1-stayzen-dcc00.cloudfunctions.net/createRazorpayOrder";
            const VERIFY_URL = import.meta.env.VITE_VERIFY_PAYMENT_URL || CREATE_ORDER_URL.replace('createRazorpayOrder', 'verifyRazorpayPayment');

            let orderId = null;
            let commissionPercent = property.commissionPercentage || 10;
            let transfersConfigured = false;

            try {
                const orderRes = await fetch(CREATE_ORDER_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        amount: advanceAmount,
                        propertyId: property.originalId || property.id || null,
                        ownerId: property.ownerId || property.userId || property.managerId || null,
                        currency: "INR",
                        receipt: `bk_${auth.currentUser.uid.slice(-8)}`
                    })
                });

                if (orderRes.ok) {
                    const orderData = await orderRes.json();
                    orderId = orderData.orderId;
                    commissionPercent = orderData.commissionPercent;
                    transfersConfigured = orderData.transfersConfigured;
                    console.log(`✅ Order created: ${orderId} | Vendor split: ${orderData.vendorSharePercent}% | Transfers: ${transfersConfigured}`);
                } else {
                    const errData = await orderRes.json();
                    console.error("Order creation failed:", errData.error);
                    alert(`Payment initialization failed: ${errData.details ? JSON.stringify(errData.details) : errData.error}. Please contact support.`);
                    setIsSubmitting(false);
                    return; 
                }
            } catch (orderErr) {
                console.error("Could not reach order service:", orderErr.message);
                alert("Payment server is currently unreachable. Please check your internet connection and try again.");
                setIsSubmitting(false);
                return;
            }

            // ── STEP 2: Open Razorpay with orderId ────────────────────────────
            const options = {
                key: import.meta.env.VITE_RAZORPAY_KEY_ID,
                amount: Math.round(advanceAmount * 100),
                currency: "INR",
                order_id: orderId || undefined, // If backend worked, use orderId (enables Route split)
                name: "StayZen",
                description: `Advance Payment - ${title}`,
                handler: async function (response) {
                    try {
                        const verifyRes = await fetch(VERIFY_URL, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                razorpay_order_id: response.razorpay_order_id || orderId,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature,
                                mode: "booking",
                                bookingData: {
                                    ...bookingData,
                                    userId: auth.currentUser.uid,
                                    userEmail: auth.currentUser.email,
                                    userName: bookingData.name,
                                    userPhone: bookingData.phone,
                                    propertyId: property.originalId || property.id,
                                    propertyName: title,
                                    ownerId: property.ownerId || property.userId || property.managerId || null,
                                    rent: displayRent,
                                    rentType: selectedUnit?.data?.rentType || property.rentType || 'Monthly',
                                    advance: advanceAmount,
                                    unitDetails: selectedUnit ? (selectedUnit.type === 'bhk' ? selectedUnit.data.bhkType : selectedUnit.data.type) : 'Standard',
                                    commissionPercentage: commissionPercent,
                                    vendorSplitConfigured: transfersConfigured
                                }
                            })
                        });

                        const verifyData = await verifyRes.json();

                        if (verifyData.verified) {
                            setStep(3);
                            // Emails and notifications are now handled by the Cloud Function for better reliability
                            console.log("✅ Booking verified and created:", verifyData.bookingId);
                        } else {
                            throw new Error(verifyData.error || "Verification failed");
                        }
                    } catch (error) {
                        console.error("Booking Creation Error:", error);
                        alert("Payment successful but booking verification failed. Please contact support with Payment ID: " + response.razorpay_payment_id);
                    } finally {
                        setIsSubmitting(false);
                    }
                },
                prefill: {
                    name: bookingData.name || auth.currentUser?.displayName || "",
                    email: auth.currentUser?.email || "",
                    contact: bookingData.phone || ""
                },
                theme: { color: "#45A194" },
                modal: {
                    ondismiss: function () {
                        setIsSubmitting(false);
                    }
                }
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', function (response) {
                alert("Payment Failed: " + response.error.description);
                setIsSubmitting(false);
            });
            rzp.open();
        } catch (error) {
            console.error("Razorpay Error:", error);
            alert("Failed to initialize payment.");
            setIsSubmitting(false);
        }
    };


    const handleStartChat = async (targetUserId, targetUserName = "Resident") => {
        if (!auth.currentUser) return navigate('/auth', { state: { from: window.location.pathname } });
        try {
            const chatId = await findOrCreateChat(
                auth.currentUser.uid,
                targetUserId,
                auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
                targetUserName
            );
            setActiveChat(chatId);
            setIsChatOpen(true);
        } catch (error) { console.error(error); }
    };

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !activeChat || !auth.currentUser) return;
        try {
            await sendMessage(activeChat, {
                text: newMessage,
                senderId: auth.currentUser.uid,
                participants: activeChat.split('_')
            });
            setNewMessage('');
        } catch (error) {
            console.error("Error sending message:", error);
        }
    };

    const handleFavorite = async () => {
        if (!auth.currentUser) {
            navigate('/auth', { state: { from: location.pathname } });
            return;
        }
        await toggleFavorite(auth.currentUser.uid, property);
    };

    const handleShare = async () => {
        const shareData = {
            title: `StayZen | ${title}`,
            text: `Check out this amazing property: ${title} in ${property.location || ''}`,
            url: window.location.href
        };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(window.location.href);
                alert('Link copied to clipboard! 📋');
            }
        } catch (err) {
            console.error('Error sharing:', err);
        }
    };

    return (
        <div className="pd-root">
            {/* Upper Header Navigation */}
            <div className="pd-header-nav">
                <button onClick={() => navigate(-1)} className="back-btn">
                    <ArrowLeft size={20} />
                    <span>Back to Explore</span>
                </button>
                <div className="pd-nav-actions">
                    <button onClick={handleFavorite} className={`action-btn ${isFavorite ? 'fav-active' : ''}`}>
                        <Heart size={20} fill={isFavorite ? "#ef4444" : "none"} color={isFavorite ? "#ef4444" : "currentColor"} />
                    </button>
                    <button className="action-btn" onClick={handleShare} title="Share Property">
                        <Share2 size={20} />
                    </button>
                </div>
            </div>

            <div className="pd-container">
                {/* ── Premium Airbnb-Style Gallery ── */}
                <div className="pd-gallery-wrapper">
                    {/* Hero image */}
                    <div
                        className="gal-hero"
                        onClick={() => { setViewerIndex(0); setShowFullscreen(true); }}
                    >
                        <img src={images[0]} alt={title} loading="lazy" decoding="async" />
                        <div className="gal-hero-shine" />
                    </div>

                    {/* 2×2 thumb grid — only when 2+ images */}
                    {images.length >= 2 && (
                        <div className="gal-thumbs">
                            {[1, 2, 3, 4].map((idx) => (
                                images[idx] ? (
                                    <div
                                        key={idx}
                                        className="gal-thumb"
                                        onClick={() => { setViewerIndex(idx); setShowFullscreen(true); }}
                                    >
                                        <img src={images[idx]} alt={`${title} ${idx + 1}`} loading="lazy" decoding="async" />
                                        {/* dim last thumb if more images remain */}
                                        {idx === 4 && images.length > 5 && (
                                            <div className="gal-thumb-more">
                                                <span>+{images.length - 5}</span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div key={idx} className="gal-thumb gal-thumb-empty" />
                                )
                            ))}
                        </div>
                    )}

                    {/* View All Photos button */}
                    {images.length > 1 && (
                        <button
                            className="gal-view-all-btn"
                            onClick={() => { setViewerIndex(0); setShowFullscreen(true); }}
                        >
                            <Layers size={16} />
                            View All {images.length} Photos
                        </button>
                    )}
                </div>

                {/* Content Grid */}
                <div className="pd-content-grid">
                    <div className="pd-main-info">
                        <div className="pd-info-card">
                            <div className="type-badge">
                                {property.postType === 'roommate' ? 'Roommate Matching' : property.type}
                            </div>
                            <h1>{title}</h1>
                            <div className="loc-string">
                                <MapPin size={18} />
                                <span>
                                    {property.address 
                                        ? `${property.address.area ? property.address.area + ', ' : ''}${property.address.city}${property.address.state ? ', ' + property.address.state : ''}`
                                        : property.location}
                                </span>
                            </div>

                            <div className="rating-row">
                                <div className="stars">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} size={16} fill={i < 4 ? "#f59e0b" : "none"} color="#f59e0b" />
                                    ))}
                                </div>
                                <span className="score">4.8 / 5.0</span>
                                {property.postType === 'roommate' && (
                                    <span className="user-badge" style={{ marginLeft: '10px', fontSize: '12px', background: '#f1f5f9', padding: '4px 8px', borderRadius: '6px', fontWeight: '700', color: '#64748b' }}>
                                        Posted by {property.userName}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Unit Selection Section */}
                        {(property.bhkAllocations?.length > 0 || property.roomConfigurations?.length > 0) && (
                            <div className="pd-section unit-selection">
                                <h3>Available Configurations</h3>
                                <div className="unit-chips">
                                    {property.bhkAllocations?.map((alloc, idx) => (
                                        <button
                                            key={`bhk-${idx}`}
                                            className={`unit-chip ${selectedUnit?.type === 'bhk' && selectedUnit?.data?.bhkType === alloc.bhkType ? 'active' : ''}`}
                                            onClick={() => setSelectedUnit({ type: 'bhk', data: alloc })}
                                        >
                                            <div className="chip-header">
                                                <Layers size={14} />
                                                <span>{alloc.bhkType}</span>
                                            </div>
                                            <div className="chip-price">₹{alloc.pricePerUnit}</div>
                                        </button>
                                    ))}
                                    {property.roomConfigurations?.map((conf, idx) => (
                                        <button
                                            key={`room-${idx}`}
                                            className={`unit-chip ${selectedUnit?.type === 'room' && selectedUnit?.data?.type === conf.type ? 'active' : ''}`}
                                            onClick={() => setSelectedUnit({ type: 'room', data: conf })}
                                        >
                                            <div className="chip-header">
                                                <Users size={14} />
                                                <span>{conf.type}</span>
                                            </div>
                                            <div className="chip-price">₹{conf.rentAmount}</div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {property.postType === 'roommate' ? (
                            <>
                                <div className="pd-section">
                                    <h3>Resident Background</h3>
                                    <div className="amenities-grid">
                                        <div className="amenity-item">
                                            <User size={20} />
                                            <span>{property.posterGender} • {property.posterOccupation || 'Resident'}</span>
                                        </div>
                                        <div className="amenity-item">
                                            <Sparkles size={20} />
                                            <span>Looking for: {property.preferredGender}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pd-section">
                                    <h3>Sharing & Space</h3>
                                    <div className="amenities-grid">
                                        <div className="amenity-item">
                                            <Users size={20} />
                                            <span>{property.sharingType || '2x Sharing'}</span>
                                        </div>
                                        {property.amenities && property.amenities.split(',').map((am, idx) => (
                                            <div className="amenity-item" key={idx}>
                                                <Info size={20} />
                                                <span>{am.trim()}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="pd-section">
                                    <h3>Ideal Roommate Qualities</h3>
                                    <div className="qualities-box" style={{ background: '#f0fdf4', padding: '15px', borderRadius: '12px', border: '1px solid #bbf7d0', color: '#166534', fontWeight: '600' }}>
                                        <CheckCircle2 size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                                        {property.qualities || 'Flexible and clean roommate'}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="pd-section">
                                <h3>Infrastructure & Amenities</h3>
                                <div className="amenities-grid">
                                    {property.propertyType !== 'Apartment' && property.wifiAvailable === 'Yes' && (
                                        <div className="amenity-item">
                                            <Wifi size={20} />
                                            <span>WiFi Available</span>
                                        </div>
                                    )}
                                    {property.powerBackup === 'Yes' && (
                                        <div className="amenity-item">
                                            <Zap size={20} />
                                            <span>Power Backup</span>
                                        </div>
                                    )}
                                    {property.parkingSpace === 'Yes' && (
                                        <div className="amenity-item">
                                            <Car size={20} />
                                            <span>Parking Space</span>
                                        </div>
                                    )}
                                    {property.waterAvailability === 'Yes' && (
                                        <div className="amenity-item">
                                            <Droplets size={20} />
                                            <span>Water Supply</span>
                                        </div>
                                    )}
                                    {property.liftAvailable === 'Yes' && (
                                        <div className="amenity-item">
                                            <ArrowUpDown size={20} />
                                            <span>Lift Access</span>
                                        </div>
                                    )}
                                    {property.cctvSecurity === 'Yes' && (
                                        <div className="amenity-item">
                                            <Shield size={20} />
                                            <span>CCTV Security</span>
                                        </div>
                                    )}
                                    {property.propertyType !== 'Apartment' && property.individualCooking === 'Yes' && (
                                        <div className="amenity-item">
                                            <Coffee size={20} />
                                            <span>Cooking Allowed</span>
                                        </div>
                                    )}
                                    {property.propertyType !== 'Apartment' && property.isProvidingAC === 'Yes' && (
                                        <div className="amenity-item">
                                            <Wind size={20} />
                                            <span>AC Room</span>
                                        </div>
                                    )}
                                    {property.propertyType !== 'Apartment' && property.wifiAvailable === 'Yes' && (
                                        <div className="amenity-item">
                                            <Wifi size={20} />
                                            <span>High Speed WiFi</span>
                                        </div>
                                    )}
                                    <div className="amenity-item">
                                        <Home size={20} />
                                        <span>{property.furnitureProvided || 'Semi-Furnished'}</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="pd-section">
                            <h3>Property Rules & Policies</h3>
                            <div className="policies-stack">
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>Advance Payment: {selectedUnit?.data?.advancePayment || property.advancePayment ? `₹${selectedUnit?.data?.advancePayment || property.advancePayment}` : 'Required'}</span>
                                </div>
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>Rent Type: {selectedUnit?.data?.rentType || property.rentType || 'Monthly'}</span>
                                </div>
                                <div className="policy-note">
                                    <CheckCircle2 size={18} className="text-pos" />
                                    <span>Notice Period: {property.noticePeriod || '1 Month'} required before vacating</span>
                                </div>
                            </div>
                        </div>

                        <div className="pd-section description">
                            <h3>{property.postType === 'roommate' ? 'Rules & Further Details' : 'About the Property'}</h3>
                            <p>{property.description || property.postDetails || 'Experience premium living at this meticulously managed property. Designed for comfort and convenience, it offers everything a modern resident needs.'}</p>
                        </div>
                    </div>

                    {/* Sticky Sidebar Booking Card */}
                    <div className="pd-sidebar">
                        <div className="sticky-booking-card">
                            <div className="price-header">
                                <div className="price-val">
                                    <span className="big">{displayRent}</span>
                                    <span className="per">{period}</span>
                                </div>
                                <div className={`status-tag ${property.emptyUnits > 0 ? 'available' : 'booked'}`}>
                                    {property.emptyUnits > 0 ? 'Available Now' : 'Fully Booked'}
                                </div>
                            </div>

                            <div className="booking-form-box">
                                {property.postType === 'roommate' ? (
                                    <div className="roommate-action-step">
                                        <div className="avail-info" style={{ background: '#fdf2f2', color: '#991b1b', marginBottom: '20px' }}>
                                            <Info size={16} />
                                            <span>Interested in being a roommate? Send a chat request to {property.userName}.</span>
                                        </div>
                                        <button
                                            className="reserve-btn"
                                            onClick={() => handleStartChat(property.userId || property.ownerId, property.userName || property.ownerName)}
                                        >
                                            Connect & Chat
                                            <MessageSquare size={20} />
                                        </button>
                                        <p style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center', marginTop: '15px', fontWeight: '600' }}>
                                            Communication is secured and only allowed once they accept your request.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        {step === 1 && (
                                            <div className="mobile-price-row-virtual">
                                                <div className="mobile-price-col">
                                                    <span className="m-price">{displayRent}</span>
                                                    <span className="m-per">PER {period === '/day' ? 'DAY' : (period === '/wk' ? 'WEEK' : 'MONTH')}</span>
                                                </div>
                                            </div>
                                        )}
                                        {step === 1 && (
                                            <div className="step-initial">
                                                <div className="form-tip">
                                                    <ShieldCheck size={14} /> Zero Brokerage • <Star size={14} /> Quality Assured
                                                </div>
                                                <div className="avail-info">
                                                    <Sparkles size={18} />
                                                    <span>Reserve your stay at {selectedUnit?.data?.bhkType || selectedUnit?.data?.type || 'this property'}.</span>
                                                </div>
                                                <button
                                                    className={`reserve-btn ${!(property.emptyUnits > 0) || hasBooked ? 'disabled' : ''}`}
                                                    onClick={property.emptyUnits > 0 && !hasBooked ? () => {
                                                        if (!auth.currentUser) {
                                                            navigate('/auth');
                                                        } else {
                                                            setStep(2);
                                                        }
                                                    } : null}
                                                    disabled={hasBooked}
                                                >
                                                    {hasBooked ? 'Already Booked' : (property.emptyUnits > 0 ? 'Book Now' : 'Join Waitlist')}
                                                    {hasBooked ? <CheckCircle2 size={20} /> : <ArrowRight size={20} />}
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}

                                {step === 2 && (
                                    <div className="step-form">
                                        <button className="form-close-btn" onClick={() => setStep(1)}><X size={20} /></button>
                                        <h4>Finalize Your Stay</h4>
                                        <div className="input-group">
                                            <label>Your Name</label>
                                            <input
                                                type="text"
                                                placeholder="Enter full name"
                                                value={bookingData.name}
                                                onChange={(e) => setBookingData({ ...bookingData, name: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label>Phone Number</label>
                                            <div className="phone-input-wrap">
                                                <input
                                                    type="tel"
                                                    placeholder="Enter 10-digit mobile"
                                                    value={bookingData.phone}
                                                    onChange={(e) => setBookingData({ ...bookingData, phone: e.target.value })}
                                                />
                                            </div>
                                            {otpError && <p className="otp-error-msg" style={{ color: '#ef4444', fontSize: '0.875rem', marginTop: '4px' }}>{otpError}</p>}
                                        </div>

                                        <div className="input-group">
                                            <label>Move-in Date</label>
                                            <input
                                                type="date"
                                                value={bookingData.moveInDate}
                                                onChange={(e) => setBookingData({ ...bookingData, moveInDate: e.target.value })}
                                            />
                                        </div>

                                        <div className="advance-summary">
                                            <div className="adv-row">
                                                <span>Advance Payment</span>
                                                <strong>₹{Number(String(selectedUnit?.data?.advancePayment || property.advancePayment || '0').replace(/[^0-9.]/g, '')) || 0}</strong>
                                            </div>
                                            <p className="adv-note">This amount will be adjusted in your first month's rent/deposit.</p>
                                        </div>



                                        <button className="confirm-btn" onClick={handleBooking} disabled={isSubmitting || hasBooked}>
                                            {isSubmitting ? 'Opening Payment Gateway...' : hasBooked ? 'Already Booked' : `Pay ₹${Number(String(selectedUnit?.data?.advancePayment || property.advancePayment || '0').replace(/[^0-9.]/g, '')) || 0} & Book Now`}
                                        </button>
                                        <button className="back-link" onClick={() => setStep(1)}>Changed my mind?</button>
                                    </div>
                                )}

                                {step === 3 && (
                                    <div className="step-success">
                                        <div className="success-icon"><CheckCircle2 size={48} /></div>
                                        <h4>Booking Confirmed!</h4>
                                        <p>Your payment for <strong>{selectedUnit?.data?.bhkType || selectedUnit?.data?.type || ''}</strong> was successful. We've notified the manager of your stay at <strong>{title}</strong>.</p>
                                        <button className="done-btn" onClick={() => navigate('/bookings')}>View My Bookings</button>
                                    </div>
                                )}
                            </div>

                            <div className="trust-badges">
                                <div className="t-node"><ShieldCheck size={16} /> <span>100% Secure</span></div>
                                <div className="t-node"><Sparkles size={16} /> <span>StayZen Verified</span></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Fullscreen Viewer Portal */}
            {createPortal(
                <AnimatePresence>
                    {showFullscreen && (
                        <motion.div
                            className="pd-lightbox-overlay"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowFullscreen(false)}
                        >
                            <button className="lb-close" onClick={() => setShowFullscreen(false)}><X size={32} /></button>

                            <div className="lb-stage" onClick={(e) => e.stopPropagation()}>
                                <button className="lb-nav prev" onClick={() => setViewerIndex((prev) => (prev - 1 + images.length) % images.length)}>
                                    <ChevronLeft size={40} />
                                </button>

                                <motion.div
                                    className="lb-img-container"
                                    key={viewerIndex}
                                    initial={{ scale: 0.9, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{ type: "spring", damping: 25 }}
                                >
                                    <img src={images[viewerIndex]} alt="Property Large View" />
                                </motion.div>

                                <button className="lb-nav next" onClick={() => setViewerIndex((prev) => (prev + 1) % images.length)}>
                                    <ChevronRight size={40} />
                                </button>
                            </div>

                            <div className="lb-counter">
                                {viewerIndex + 1} / {images.length}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
            {/* Floating Chat Modal */}
            <AnimatePresence>
                {isChatOpen && activeChat && (
                    <motion.div 
                        className="floating-chat-container glass-card"
                        initial={{ opacity: 0, y: 100, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 100, scale: 0.9 }}
                    >
                        <div className="chat-header-mini">
                            <div className="user-info-mini">
                                <div className="status-dot-active"></div>
                                <span>Quick Connect</span>
                            </div>
                            <button onClick={() => setIsChatOpen(false)}><X size={18} /></button>
                        </div>
                        
                        <div className="chat-messages-mini">
                            {messages.length === 0 ? (
                                <div className="empty-chat-mini">
                                    <MessageSquare size={32} />
                                    <p>Start your conversation...</p>
                                </div>
                            ) : (
                                messages.map((m, i) => (
                                    <div key={i} className={`msg-bubble-mini ${m.senderId === auth.currentUser?.uid ? 'sent' : 'received'}`}>
                                        <p>{m.text}</p>
                                    </div>
                                ))
                            )}
                        </div>

                        <form className="chat-input-mini" onSubmit={handleSendMessage}>
                            <input 
                                type="text" 
                                placeholder="Type a message..." 
                                value={newMessage}
                                onChange={(e) => setNewMessage(e.target.value)}
                            />
                            <button type="submit"><Send size={18} /></button>
                        </form>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default PropertyDetails;
