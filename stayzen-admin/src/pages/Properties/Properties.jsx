import React, { useState, useEffect } from 'react';
import './Properties.css';
import { db } from '../../firebase';
import { Search, Check, X, Eye, MapPin, Building2, Phone, Mail, Globe, Layers, Calendar, Users, ClipboardList, Clock, IndianRupee } from 'lucide-react';
import { collection, query, onSnapshot, updateDoc, doc, orderBy, addDoc, where, getDocs, getDoc, limit } from 'firebase/firestore';

const Properties = () => {
    const [activeTab, setActiveTab] = useState('Processing');
    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [showBookingsModal, setShowBookingsModal] = useState(false);
    const [propertyBookings, setPropertyBookings] = useState([]);
    const [loadingBookings, setLoadingBookings] = useState(false);
    const [commission, setCommission] = useState('');
    const [globalDefaultCommission, setGlobalDefaultCommission] = useState(null);
    const [commissionError, setCommissionError] = useState('');
    const [isApproving, setIsApproving] = useState(false);

    // ── Load global commission default from settings ──
    useEffect(() => {
        const fetchGlobalCommission = async () => {
            try {
                const snap = await getDoc(doc(db, 'settings', 'payouts'));
                if (snap.exists()) {
                    const val = snap.data().adminCommission;
                    setGlobalDefaultCommission(val);
                }
            } catch (err) {
                console.error('Failed to load global commission:', err);
            }
        };
        fetchGlobalCommission();
    }, []);

    // ── Load properties ──
    useEffect(() => {
        setLoading(true);
        const q = query(collection(db, 'properties'));

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const propsData = [];
            querySnapshot.forEach((doc) => {
                propsData.push({ id: doc.id, ...doc.data() });
            });

            propsData.sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt) : 0;
                const dateB = b.createdAt ? new Date(b.createdAt) : 0;
                return dateB - dateA;
            });

            setProperties(propsData);
            setLoading(false);
        }, (error) => {
            console.error('Firestore error:', error);
            setProperties([]);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleStatusUpdate = async (propertyId, newStatus) => {
        // If approving, commission MUST be explicitly confirmed via modal
        if (newStatus === 'Approved') {
            const commVal = Number(commission);
            if (commission === '' || isNaN(commVal) || commVal < 0 || commVal > 100) {
                setCommissionError('Please enter a valid commission (0–100%) before approving.');
                return;
            }
            setCommissionError('');
        }

        setIsApproving(true);
        try {
            const propertyRef = doc(db, 'properties', propertyId);
            const propertySnapshot = properties.find(p => p.id === propertyId);

            let updateData = {
                status: newStatus,
                updatedAt: new Date().toISOString()
            };

            // ── HANDLE EDIT REQUEST APPROVAL ──
            if (newStatus === 'Approved' && propertySnapshot.editStatus === 'Pending Approval') {
                const editRequestsRef = collection(db, 'property_edits');
                // Removed orderBy to avoid Firestore index requirement issues
                const q = query(
                    editRequestsRef,
                    where('propertyId', '==', propertyId),
                    where('status', '==', 'Pending')
                );
                const editSnap = await getDocs(q);
                
                if (!editSnap.empty) {
                    // Sort in-memory to find the latest request
                    const sortedDocs = editSnap.docs.sort((a,b) => 
                        new Date(b.data().createdAt || 0) - new Date(a.data().createdAt || 0)
                    );
                    
                    const editDoc = sortedDocs[0];
                    const newData = editDoc.data();
                    
                    // Merge new data
                    const { status: editStatusVal, propertyId: pid, id: eid, createdAt: ecat, ...actualData } = newData;
                    updateData = {
                        ...updateData,
                        ...actualData,
                        editStatus: 'Approved'
                    };
                    
                    await updateDoc(doc(db, 'property_edits', editDoc.id), {
                        status: 'Approved',
                        approvedAt: new Date().toISOString()
                    });
                }
            } else if (newStatus === 'Rejected' && propertySnapshot.editStatus === 'Pending Approval') {
                updateData.editStatus = 'Rejected';
                const editRequestsRef = collection(db, 'property_edits');
                const q = query(editRequestsRef, where('propertyId', '==', propertyId), where('status', '==', 'Pending'));
                const editSnap = await getDocs(q);
                for (const edoc of editSnap.docs) {
                    await updateDoc(doc(db, 'property_edits', edoc.id), { status: 'Rejected' });
                }
            }

            if (newStatus === 'Approved' && !propertySnapshot.commissionPercentage) {
                updateData.commissionPercentage = Number(commission);
            }

            await updateDoc(propertyRef, updateData);
            alert(`Property ${newStatus === 'Approved' ? 'approved' : 'rejected'} successfully!`);

            if (propertySnapshot) {
                // Determine target user UID for notification (prioritize ownerId/userId)
                const targetId = propertySnapshot.ownerId || propertySnapshot.userId || propertySnapshot.authEmail || propertySnapshot.email;

                if (targetId) {
                    await addDoc(collection(db, 'notifications'), {
                        type: 'PROPERTY_STATUS',
                        title: `Property ${newStatus}`,
                        message: `Your property "${propertySnapshot.name}" has been ${newStatus.toLowerCase()} by the admin.`,
                        targetId: targetId,
                        propertyId: propertyId,
                        status: 'unread',
                        createdAt: new Date().toISOString()
                    });
                }

                // 📧 Trigger Approval/Rejection Email
                if (propertySnapshot.email) {
                    const isApproved = newStatus === 'Approved';
                    const isEditRequest = propertySnapshot.editStatus === 'Pending Approval';
                    
                    await addDoc(collection(db, 'mail'), {
                        to: propertySnapshot.email,
                        message: {
                            subject: isApproved
                                ? (isEditRequest ? `Property Edits Approved: ${propertySnapshot.name}` : `Good News! Your ${propertySnapshot.type} is Approved`)
                                : `Update regarding your ${propertySnapshot.type} details`,
                            html: `
                                <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
                                    <h2 style="color: ${isApproved ? '#45A194' : '#ef4444'};">
                                        Hello ${propertySnapshot.manager},
                                    </h2>
                                    <p>Your ${propertySnapshot.type} <strong>"${propertySnapshot.name}"</strong> updates have been <strong>${newStatus.toLowerCase()}</strong> by the admin.</p>
                                    ${isApproved
                                    ? `<p>Your property details have been updated successfully. ${isEditRequest ? 'You can now publish your post with the new information.' : 'You can now log in to your dashboard and start hosting.'}</p>`
                                    : `<p>Please review your details and submit the changes again, or contact support if you have any questions.</p>`
                                }
                                    <br>
                                    <p>Best regards,<br>The StayZen Team</p>
                                </div>
                            `,
                        }
                    });
                }
            }
            if (showModal) setShowModal(false);
        } catch (error) {
            console.error('Status update error:', error);
        } finally {
            setIsApproving(false);
        }
    };

    // Direct quick-approve from table must go through modal so admin sets commission
    const handleQuickApprove = (prop) => {
        handleViewDetails(prop, 'approve');
    };

    const handleViewDetails = (property, intent = 'view') => {
        setSelectedProperty(property);
        setCommissionError('');
        // If property already has commission set, show it.
        // Otherwise leave blank so admin MUST enter it.
        if (property.commissionPercentage !== undefined && property.commissionPercentage !== null) {
            setCommission(property.commissionPercentage);
        } else {
            // Pre-fill with global default if available so admin sees the suggestion
            setCommission(globalDefaultCommission !== null ? globalDefaultCommission : '');
        }
        setShowModal(true);
    };

    const handleViewBookings = async (property) => {
        setSelectedProperty(property);
        setShowBookingsModal(true);
        setLoadingBookings(true);
        try {
            // Fetch all bookings for this specific property
            // We use both name match and propertyId for robustness
            const bookingsRef = collection(db, 'bookings');
            const q = query(
                bookingsRef,
                where('propertyName', '==', property.name)
            );
            const querySnapshot = await getDocs(q);
            const bookingsData = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            // Filter by ID if available just in case of name collisions
            const filtered = property.id ? bookingsData.filter(b => !b.propertyId || b.propertyId === property.id) : bookingsData;
            
            setPropertyBookings(filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)));
        } catch (error) {
            console.error("Error fetching bookings:", error);
            setPropertyBookings([]);
        } finally {
            setLoadingBookings(false);
        }
    };

    const filteredProperties = properties.filter(p => {
        if (activeTab === 'Edits') return p.editStatus === 'Pending Approval';
        return p.status === activeTab;
    });

    return (
        <div className="properties-page">
            <div className="page-header">
                <div className="header-info">
                    <h1>Property Listings</h1>
                    <p>Review and manage property registrations from managers.</p>
                </div>
                <div className="header-actions">
                    <div className="local-search">
                        <Search size={18} className="search-icon" />
                        <input type="text" placeholder="Filter by name or manager..." />
                    </div>
                </div>
            </div>

            <div className="tabs-container">
                <button className={`tab-btn ${activeTab === 'Processing' ? 'active' : ''}`} onClick={() => setActiveTab('Processing')}>
                    Processing <span>({properties.filter(p => p.status === 'Processing').length})</span>
                </button>
                <button className={`tab-btn ${activeTab === 'Edits' ? 'active' : ''}`} onClick={() => setActiveTab('Edits')}>
                    Edit Requests <span>({properties.filter(p => p.editStatus === 'Pending Approval').length})</span>
                </button>
                <button className={`tab-btn ${activeTab === 'Approved' ? 'active' : ''}`} onClick={() => setActiveTab('Approved')}>
                    Approved
                </button>
                <button className={`tab-btn ${activeTab === 'Rejected' ? 'active' : ''}`} onClick={() => setActiveTab('Rejected')}>
                    Rejected
                </button>
            </div>

            <div className="properties-list-container">
                {loading ? (
                    <div className="loading-state">
                        <div className="spinner"></div>
                        <span>Syncing properties...</span>
                    </div>
                ) : (
                    <>
                        {/* Desktop Table View */}
                        <div className="properties-table-card desktop-only">
                            <table className="properties-table">
                                <thead>
                                    <tr>
                                        <th>Property Name</th>
                                        <th>Manager</th>
                                        <th>Type</th>
                                        <th>Total Units</th>
                                        <th>Location</th>
                                        <th>Date Filed</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredProperties.map(prop => (
                                        <tr key={prop.id} className="property-row">
                                            <td>
                                                <div className="prop-name-cell">
                                                    <div className="prop-avatar">
                                                        <Building2 size={16} />
                                                    </div>
                                                    <span className="prop-name">{prop.name}</span>
                                                    {prop.editStatus === 'Pending Approval' && (
                                                        <span className="edit-indicator-badge">EDIT</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td>
                                                <span className="manager-name">{prop.manager}</span>
                                            </td>
                                            <td>
                                                <span className="badge-type">{prop.type === 'Room' ? 'Hotel' : prop.type}</span>
                                            </td>
                                            <td>
                                                <div className="rent-units">
                                                    <div className="units-text">{prop.units} Units</div>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="location-cell">
                                                    <MapPin size={12} className="loc-icon" />
                                                    <span className="location-text">
                                                        {prop.city || prop.address?.city || 'N/A'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="date-text">{prop.createdAt ? new Date(prop.createdAt).toLocaleDateString() : 'N/A'}</span>
                                            </td>
                                            <td>
                                                <div className="action-btns">
                                                    {(prop.status !== 'Approved' || prop.editStatus === 'Pending Approval') && (
                                                        <button
                                                            className={`action-icon-btn approve ${prop.editStatus === 'Pending Approval' ? 'edit-mode' : ''}`}
                                                            title={prop.editStatus === 'Pending Approval' ? 'Approve Edits' : 'Set Commission & Approve'}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleQuickApprove(prop);
                                                            }}
                                                        >
                                                            <Check size={16} />
                                                        </button>
                                                    )}
                                                    {(prop.status !== 'Rejected' || prop.editStatus === 'Pending Approval') && (
                                                        <button
                                                            className={`action-icon-btn reject ${prop.editStatus === 'Pending Approval' ? 'edit-mode' : ''}`}
                                                            title={prop.editStatus === 'Pending Approval' ? 'Reject Edits' : 'Reject'}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleStatusUpdate(prop.id, 'Rejected');
                                                            }}
                                                        >
                                                            <X size={16} />
                                                        </button>
                                                    )}
                                                    <button className="view-details-btn" onClick={() => handleViewDetails(prop)}>
                                                        <Eye size={16} />
                                                        <span>View</span>
                                                    </button>
                                                    {prop.status === 'Approved' && (
                                                        <button 
                                                            className="action-icon-btn bookings" 
                                                            title="View Bookings"
                                                            style={{ background: '#eff6ff', color: '#3b82f6', borderColor: '#dbeafe' }}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleViewBookings(prop);
                                                            }}
                                                        >
                                                            <Users size={16} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Card View */}
                        <div className="mobile-property-cards mobile-only">
                            {filteredProperties.map(prop => (
                                <div key={prop.id} className="mobile-prop-card" onClick={() => handleViewDetails(prop)}>
                                    <div className="card-top">
                                        <div className="card-title-group">
                                            <div className="card-avatar">
                                                <Building2 size={18} />
                                            </div>
                                            <div className="card-main-info">
                                                <span className="card-prop-name">
                                                    {prop.name}
                                                    {prop.editStatus === 'Pending Approval' && <span className="edit-indicator-badge">EDIT</span>}
                                                </span>
                                                <span className="card-manager">{prop.manager}</span>
                                            </div>
                                        </div>
                                        <span className="badge-type">{prop.type}</span>
                                    </div>
                                    <div className="card-details">
                                        <div className="card-detail-item">
                                            <Layers size={14} />
                                            <span>{prop.units} Units</span>
                                        </div>
                                        <div className="card-detail-item">
                                            <MapPin size={14} />
                                            <span>{prop.city || 'N/A'}</span>
                                        </div>
                                        <div className="card-detail-item">
                                            <Calendar size={14} />
                                            <span>{prop.createdAt ? new Date(prop.createdAt).toLocaleDateString() : 'N/A'}</span>
                                        </div>
                                    </div>
                                    <div className="card-actions">
                                        <div className="status-actions">
                                            {prop.status !== 'Approved' && (
                                                <button className="card-btn approve" onClick={(e) => { e.stopPropagation(); handleQuickApprove(prop); }}>
                                                    Approve
                                                </button>
                                            )}
                                            {prop.status !== 'Rejected' && (
                                                <button className="card-btn reject" onClick={(e) => { e.stopPropagation(); handleStatusUpdate(prop.id, 'Rejected'); }}>
                                                    Reject
                                                </button>
                                            )}
                                        </div>
                                        <button className="card-view-btn">
                                            <Eye size={16} />
                                            View Details
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
                {!loading && filteredProperties.length === 0 && (
                    <div className="empty-state">
                        <Building2 size={48} className="empty-icon" />
                        <p>No {activeTab.toLowerCase()} properties at the moment.</p>
                    </div>
                )}
            </div>

            {showModal && selectedProperty && (
                <div className="p-modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="p-modal-container" onClick={e => e.stopPropagation()}>
                        <div className="p-modal-header">
                            <div className="p-modal-title-group">
                                <h2 className="p-modal-main-title">Property Registration</h2>
                                <div className="p-modal-status-line">
                                    <span className={`p-modal-status-tag ${selectedProperty.status.toLowerCase()}`}>
                                        <span className="p-modal-dot"></span>
                                        {selectedProperty.status}
                                    </span>
                                    {selectedProperty.editStatus === 'Pending Approval' && (
                                        <span className="p-modal-status-tag processing" style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a' }}>
                                            <Clock size={12} />
                                            EDIT PENDING
                                        </span>
                                    )}
                                    <span className="p-modal-id-tag">
                                        ID: {selectedProperty.id.substring(0, 8).toUpperCase()} • {selectedProperty.createdAt ? new Date(selectedProperty.createdAt).toLocaleDateString() : 'N/A'}
                                    </span>
                                </div>
                            </div>
                            <button className="p-modal-close-icon" onClick={() => setShowModal(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-modal-body">
                            <div className="p-modal-content-left">
                                <section className="p-modal-section">
                                    <div className="p-modal-section-header">
                                        <Building2 size={15} />
                                        Registration Overview
                                    </div>
                                    <div className="p-modal-info-grid">
                                        <div className="p-modal-data-card">
                                            <label>PROPERTY NAME</label>
                                            <p>{selectedProperty.name}</p>
                                        </div>
                                        <div className="p-modal-data-card">
                                            <label>MANAGED BY</label>
                                            <p>{selectedProperty.manager || 'Not Assigned'}</p>
                                        </div>
                                        <div className="p-modal-data-card">
                                            <label>PROPERTY TYPE</label>
                                            <p className="p-modal-accent-text">{selectedProperty.type}</p>
                                        </div>
                                        <div className={`p-modal-data-card p-modal-commission-box ${commissionError ? 'error' : (commission === '' ? 'pending' : 'valid')}`}>
                                            <label>ADMIN COMMISSION (%)</label>
                                            <div className="p-modal-input-group">
                                                <input
                                                    type="number"
                                                    placeholder={globalDefaultCommission !== null ? `Default: ${globalDefaultCommission}` : '0'}
                                                    value={commission}
                                                    onChange={(e) => { setCommission(e.target.value); setCommissionError(''); }}
                                                />
                                                <span className="p-modal-symbol">%</span>
                                            </div>
                                            {commissionError && <span className="p-modal-error-msg">{commissionError}</span>}
                                        </div>
                                    </div>
                                </section>

                                <section className="p-modal-section">
                                    <div className="p-modal-section-header">
                                        <MapPin size={15} />
                                        Physical Location
                                    </div>
                                    <div className="p-modal-address-hero">
                                        <div className="p-modal-address-text">
                                            <h4>Verified Property Address</h4>
                                            <p>{selectedProperty.colonyArea || selectedProperty.address?.area || ''}, {selectedProperty.city}, {selectedProperty.state || ''}</p>
                                        </div>
                                        <a
                                            href={selectedProperty.googleMapsLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedProperty.name + ' ' + selectedProperty.city)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-modal-map-link"
                                        >
                                            <Globe size={18} />
                                            View on Maps
                                        </a>
                                    </div>
                                </section>

                                {selectedProperty.propertyImages && selectedProperty.propertyImages.length > 0 && (
                                    <section className="p-modal-section">
                                        <div className="p-modal-section-header">Property Gallery</div>
                                        <div className="p-modal-gallery">
                                            {selectedProperty.propertyImages.map((img, i) => (
                                                <img key={i} src={img} alt="Preview" className="p-modal-gallery-item" />
                                            ))}
                                        </div>
                                    </section>
                                )}
                            </div>

                            <div className="p-modal-content-right">
                                <section className="p-modal-section">
                                    <div className="p-modal-section-header">Point of Contact</div>
                                    <div className="p-modal-contact-stack">
                                        <div className="p-modal-contact-card">
                                            <div className="p-modal-icon-disc"><Phone size={18} /></div>
                                            <div className="p-modal-stat-box">
                                                <label>DIRECT LINE</label>
                                                <span>{selectedProperty.contactNumber}</span>
                                            </div>
                                        </div>
                                        <div className="p-modal-contact-card">
                                            <div className="p-modal-icon-disc"><Mail size={18} /></div>
                                            <div className="p-modal-stat-box">
                                                <label>EMAIL ADDRESS</label>
                                                <span>{selectedProperty.email}</span>
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                <section className="p-modal-section">
                                    <div className="p-modal-section-header">Property Specs</div>
                                    <div className="p-modal-specs-grid">
                                        <div className="p-modal-spec-item">
                                            <label>UNITS</label>
                                            <p>{selectedProperty.units}</p>
                                        </div>
                                        {selectedProperty.features && Object.entries(selectedProperty.features)
                                            .filter(([_, v]) => v && v !== '')
                                            .map(([k, v]) => (
                                                <div key={k} className="p-modal-spec-item">
                                                    <label>{k.replace(/([A-Z])/g, ' $1').toUpperCase().trim()}</label>
                                                    <p>{v}</p>
                                                </div>
                                            ))}
                                    </div>
                                </section>
                            </div>
                        </div>

                        <div className="p-modal-footer">
                            <button className="p-modal-btn-cancel" onClick={() => setShowModal(false)}>Close View</button>
                            <div className="p-modal-btn-group">
                                { (selectedProperty.status !== 'Rejected' || selectedProperty.editStatus === 'Pending Approval') && (
                                    <button className="p-modal-btn-deny" onClick={() => handleStatusUpdate(selectedProperty.id, 'Rejected')} disabled={isApproving}>
                                        {selectedProperty.editStatus === 'Pending Approval' ? 'Reject Changes' : 'Reject Listing'}
                                    </button>
                                )}
                                {(selectedProperty.status !== 'Approved' || selectedProperty.editStatus === 'Pending Approval') && (
                                    <button
                                        className="p-modal-btn-confirm"
                                        onClick={() => handleStatusUpdate(selectedProperty.id, 'Approved')}
                                        disabled={isApproving || (selectedProperty.status !== 'Approved' && commission === '')}
                                    >
                                        {isApproving ? 'Approving...' : (selectedProperty.editStatus === 'Pending Approval' ? 'Approve Changes' : 'Approve & List')}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {showBookingsModal && selectedProperty && (
                <div className="modal-overlay" onClick={() => setShowBookingsModal(false)}>
                    <div className="details-modal bookings-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '900px' }}>
                        <div className="modal-header-modern">
                            <div className="header-left-group">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <div style={{ background: '#eff6ff', color: '#3b82f6', padding: '10px', borderRadius: '12px' }}>
                                        <ClipboardList size={24} />
                                    </div>
                                    <div>
                                        <h2 style={{ margin: 0 }}>Property Bookings</h2>
                                        <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Guest roster for <strong>{selectedProperty.name}</strong></p>
                                    </div>
                                </div>
                            </div>
                            <button className="modern-close-btn" onClick={() => setShowBookingsModal(false)}>
                                <X size={20} />
                            </button>
                        </div>

                        <div className="modal-body-modern" style={{ padding: '24px' }}>
                            {loadingBookings ? (
                                <div className="loading-state" style={{ padding: '60px 0' }}>
                                    <div className="spinner"></div>
                                    <span>Retrieving guest list...</span>
                                </div>
                            ) : propertyBookings.length > 0 ? (
                                <div className="bookings-table-wrapper" style={{ overflowX: 'auto' }}>
                                    <table className="properties-table" style={{ minWidth: '800px' }}>
                                        <thead>
                                            <tr>
                                                <th>Customer Name</th>
                                                <th>Check-in/Out</th>
                                                <th>Units/Guests</th>
                                                <th>Amount Paid</th>
                                                <th>Status</th>
                                                <th>Date Booked</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {propertyBookings.map(booking => (
                                                <tr key={booking.id}>
                                                    <td>
                                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>{booking.userName || 'Unknown Guest'}</span>
                                                            <span style={{ fontSize: '11px', color: '#64748b' }}>{booking.userEmail}</span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                                                            <Clock size={12} color="#94a3b8" />
                                                            <span>{booking.checkIn && booking.checkOut ? `${booking.checkIn} → ${booking.checkOut}` : 'N/A'}</span>
                                                        </div>
                                                    </td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        <span className="badge-type">{booking.roomType || booking.unitType || 'Unit'} ({booking.guests || 1} Guests)</span>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontWeight: 700, color: '#45A194', display: 'flex', alignItems: 'center' }}>
                                                            <IndianRupee size={14} />
                                                            <span>{booking.advance || booking.paidAmount || booking.totalAmount || 0}</span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`modern-badge ${booking.status?.toLowerCase().replace(' ', '-') || 'pending'}`} style={{ fontSize: '10px', padding: '4px 8px' }}>
                                                            {booking.status || 'Pending'}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                                                            {booking.createdAt ? new Date(booking.createdAt).toLocaleDateString() : 'N/A'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="empty-state" style={{ padding: '60px 0' }}>
                                    <Users size={48} color="#cbd5e1" />
                                    <p>No active bookings found for this property.</p>
                                </div>
                            )}
                        </div>

                        <div className="premium-footer">
                            <div style={{ color: '#64748b', fontSize: '13px' }}>
                                Total {propertyBookings.length} bookings discovered
                            </div>
                            <button className="modern-btn close" onClick={() => setShowBookingsModal(false)}>Close Roster</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};


export default Properties;
