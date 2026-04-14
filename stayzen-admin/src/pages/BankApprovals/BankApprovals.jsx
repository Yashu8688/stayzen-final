import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, getDoc } from 'firebase/firestore';
import { CheckCircle, XCircle, Clock, Search, ExternalLink, Landmark } from 'lucide-react';
import './BankApprovals.css';

const BankApprovals = () => {
    const [approvals, setApprovals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [actionLoading, setActionLoading] = useState(null);

    useEffect(() => {
        const q = query(
            collection(db, 'bank'),
            where('onboardingStatus', '==', 'Pending')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setApprovals(data);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleApprove = async (approval) => {
        if (!window.confirm(`Are you sure you want to approve bank details for ${approval.accountHolderName}?`)) return;
        
        setActionLoading(approval.id);
        const CLOUD_FUNCTION_URL = import.meta.env.VITE_CREATE_ACCOUNT_URL || "https://createrazorpayaccount-oesugqjthq-el.a.run.app";

        try {
            const response = await fetch(CLOUD_FUNCTION_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userId: approval.id,
                    accountHolderName: approval.accountHolderName,
                    accountNumber: approval.accountNumber,
                    ifscCode: approval.ifscCode,
                    bankName: approval.bankName
                })
            });

            if (response.ok) {
                const result = await response.json();
                alert(`✅ Successfully linked! Razorpay Account ID: ${result.razorpayAccountId}`);
            } else {
                let errorMsg = "Verification failed";
                try {
                    const errData = await response.json();
                    errorMsg = errData.details || errData.error || errorMsg;
                } catch (e) {
                    errorMsg = `Server error (${response.status}). Please ensure Cloud Functions are deployed.`;
                }
                throw new Error(errorMsg);
            }
        } catch (error) {
            console.error("Approval flow failed:", error);
            alert(`⚠️ Error: ${error.message}`);
        } finally {
            setActionLoading(null);
        }
    };

    const handleManualLink = async (approval) => {
        const accountId = window.prompt(`Enter the Razorpay Account ID for ${approval.accountHolderName} (e.g., acc_XXXXXXX):`);
        
        if (!accountId) return;

        setActionLoading(approval.id);
        try {
            await updateDoc(doc(db, 'bank', approval.id), {
                razorpayAccountId: accountId.trim(),
                onboardingStatus: 'Linked',
                verified: true,
                updatedAt: new Date().toISOString()
            });
            alert('✅ Success: Bank details linked manually!');
        } catch (error) {
            console.error("Manual link failed:", error);
            alert('⚠️ Failed to save account ID.');
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async (approval) => {
        if (!window.confirm('Reject these bank details? The vendor will need to update them.')) return;
        
        setActionLoading(approval.id);
        try {
            await updateDoc(doc(db, 'bank', approval.id), {
                onboardingStatus: 'Rejected',
                updatedAt: new Date().toISOString()
            });
            alert('Bank details rejected.');
        } catch (error) {
            alert('Failed to update status.');
        } finally {
            setActionLoading(null);
        }
    };

    const filteredApprovals = approvals.filter(item => 
        item.accountHolderName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.bankName?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="bank-approvals-page">
            <div className="approval-header">
                <div className="header-info">
                    <h1>Bank Account Approvals</h1>
                    <p>Verify and link vendor bank accounts to Razorpay Route</p>
                </div>
                <div className="stats-cards">
                    <div className="stat-card pending">
                        <Clock size={20} />
                        <div className="stat-info">
                            <span className="stat-value">{approvals.length}</span>
                            <span className="stat-label">Pending Reviews</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="table-controls">
                <div className="search-box">
                    <Search size={18} />
                    <input 
                        type="text" 
                        placeholder="Search by holder name or bank..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>

            <div className="approvals-table-container">
                {loading ? (
                    <div className="table-loading">Loading pending requests...</div>
                ) : filteredApprovals.length > 0 ? (
                    <table className="approvals-table">
                        <thead>
                            <tr>
                                <th>Account Holder</th>
                                <th>Bank Details</th>
                                <th>Account Number</th>
                                <th>IFSC Code</th>
                                <th>Created At</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredApprovals.map((item) => (
                                <tr key={item.id}>
                                    <td>
                                        <div className="holder-cell">
                                            <div className="avatar">{item.accountHolderName?.charAt(0)}</div>
                                            <div className="holder-info">
                                                <span className="holder-name">{item.accountHolderName}</span>
                                                <span className="vendor-id">{item.id}</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <div className="bank-cell">
                                            <Landmark size={14} />
                                            <span>{item.bankName}</span>
                                        </div>
                                    </td>
                                    <td><code>{item.accountNumber}</code></td>
                                    <td><code>{item.ifscCode}</code></td>
                                    <td>{item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '4/10/2026'}</td>
                                    <td>
                                        <div className="action-btns">
                                            <button 
                                                className="btn-approve" 
                                                onClick={() => handleApprove(item)}
                                                disabled={actionLoading === item.id}
                                                title="Try automatic link via Razorpay"
                                            >
                                                {actionLoading === item.id ? 'Linking...' : 'Auto Link'}
                                            </button>
                                            <button 
                                                className="btn-link-manual" 
                                                onClick={() => handleManualLink(item)}
                                                disabled={actionLoading === item.id}
                                                title="Enter Razorpay ID manually"
                                            >
                                                Manual Link
                                            </button>
                                            <button 
                                                className="btn-reject" 
                                                onClick={() => handleReject(item)}
                                                disabled={actionLoading === item.id}
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <div className="empty-state">
                        <CheckCircle size={48} />
                        <h3>All caught up!</h3>
                        <p>No pending bank accounts to review.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BankApprovals;
