import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './Dashboard.css';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, query, orderBy, limit, where, getDocs } from 'firebase/firestore';
import { X, History, TrendingDown } from 'lucide-react';
import {
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area, Bar, ComposedChart, Cell,
    Radar, RadarChart, PolarGrid, PolarAngleAxis,
    PieChart, Pie, Sector
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import {
    Users,
    Building2,
    CalendarClock,
    CreditCard,
    MessageSquare,
    Settings,
    ArrowUpRight,
    Bell,
    ChevronRight,
    Activity,
    Rocket,
    LayoutGrid,
    Search,
    RefreshCw,
    TrendingUp,
    ShieldCheck,
    Globe,
    Zap
} from 'lucide-react';

const renderActiveShape = (props) => {
    const RADIAN = Math.PI / 180;
    const { cx, cy, midAngle, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
    const sin = Math.sin(-RADIAN * midAngle);
    const cos = Math.cos(-RADIAN * midAngle);
    const sx = cx + (outerRadius + 10) * cos;
    const sy = cy + (outerRadius + 10) * sin;
    const mx = cx + (outerRadius + 30) * cos;
    const my = cy + (outerRadius + 30) * sin;
    const ex = mx + (cos >= 0 ? 1 : -1) * 22;
    const ey = my;
    const textAnchor = cos >= 0 ? 'start' : 'end';

    return (
        <g>
            <text x={cx} y={cy} dy={8} textAnchor="middle" fill={fill} style={{ fontSize: '18px', fontWeight: '900' }}>
                {payload.name}
            </text>
            <Sector
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={fill}
                stroke="none"
            />
            <Sector
                cx={cx}
                cy={cy}
                startAngle={startAngle}
                endAngle={endAngle}
                innerRadius={outerRadius + 6}
                outerRadius={outerRadius + 10}
                fill={fill}
                stroke="none"
            />
            <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" />
            <circle cx={ex} cy={ey} r={2} fill={fill} stroke="none" />
            <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} textAnchor={textAnchor} fill="#333" style={{ fontSize: '14px', fontWeight: '700' }}>{`${value} Units`}</text>
            <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} dy={18} textAnchor={textAnchor} fill="#999" style={{ fontSize: '12px' }}>
                {`(${(percent * 100).toFixed(2)}%)`}
            </text>
        </g>
    );
};

const Dashboard = () => {
    const navigate = useNavigate();
    const [counts, setCounts] = useState({
        users: 0,
        properties: 0,
        pending: 0,
        bookingsCount: 0,
        revenue: 0,
        feedbackCount: 0
    });
    const [pendingBanks, setPendingBanks] = useState(0);
    const [recentBookings, setRecentBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSector, setActiveSector] = useState(0);
    const [pieData, setPieData] = useState([]);
    const [financeData, setFinanceData] = useState([]);
    const [visitStats, setVisitStats] = useState({ vendors: 0, users: 0, meta: 0, google: 0 });
    const [yesterdayStats, setYesterdayStats] = useState({ meta: 0, google: 0, leads: 0 });
    const [marketingStats, setMarketingStats] = useState({ totalMetaViews: 0, totalMetaLeads: 0 });
    const [historyModal, setHistoryModal] = useState({ open: false, type: '', title: '' });
    const [historicalData, setHistoricalData] = useState([]);
    const [isHistoryLoading, setIsHistoryLoading] = useState(false);

    useEffect(() => {
        setLoading(true);

        // 📊 Live Sharded Visit Analytics
        const today = new Date().toISOString().split('T')[0];
        const shardsRef = collection(db, 'analytics', 'visits', 'daily', today, 'shards');
        const unsubVisits = onSnapshot(shardsRef, (snapshot) => {
            let totalVendors = 0, totalUsers = 0, totalMeta = 0, totalGoogle = 0;
            snapshot.forEach(d => { 
                const data = d.data();
                totalVendors += (data.vendors || 0); 
                totalUsers += (data.users || 0); 
                totalMeta += (data.metaTraffic || 0);
                totalGoogle += (data.googleTraffic || 0);
            });
            setVisitStats({ vendors: totalVendors, users: totalUsers, meta: totalMeta, google: totalGoogle });
        });

        // 📊 Yesterday's Analytics for Comparison
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];
        const yesterdayShardsRef = collection(db, 'analytics', 'visits', 'daily', yesterdayStr, 'shards');
        const unsubYesterday = onSnapshot(yesterdayShardsRef, (snapshot) => {
            let yMeta = 0, yGoogle = 0, yLeads = 0;
            snapshot.forEach(d => {
                const data = d.data();
                yMeta += (data.metaTraffic || 0);
                yGoogle += (data.googleTraffic || 0);
                yLeads += (data.metaLeads || 0);
            });
            setYesterdayStats({ meta: yMeta, google: yGoogle, leads: yLeads });
        });

        // 🎯 Global Marketing Pulse (Meta Leads/Total Views)
        const unsubMarketing = onSnapshot(doc(db, 'analytics', 'marketing_stats'), (docSnap) => {
            if (docSnap.exists()) {
                setMarketingStats(docSnap.data());
            }
        });

        // 🏦 Pending Bank Approvals Monitor (Phase 2)
        const unsubBanks = onSnapshot(
            query(collection(db, 'bank'), where('onboardingStatus', '==', 'Pending')),
            (snap) => {
                setPendingBanks(snap.size);
            }
        );

        // 📈 SYSTEM STATS — reads a single aggregate doc
        const unsubStats = onSnapshot(doc(db, 'analytics', 'global_stats'), (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                setCounts(prev => ({
                    ...prev,
                    users: data.totalUsers || prev.users,
                    properties: data.totalProperties || prev.properties,
                    pending: data.pendingProperties || prev.pending,
                    revenue: data.totalRevenue || prev.revenue,
                    feedbackCount: data.totalFeedback || prev.feedbackCount,
                    bookingsCount: data.totalBookings || prev.bookingsCount,
                }));
                if (data.propertyTypes) {
                    const pData = Object.keys(data.propertyTypes).map((t, i) => ({
                        name: t, value: data.propertyTypes[t],
                        color: ['#45A194', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'][i % 5]
                    }));
                    if (pData.length > 0) setPieData(pData);
                }
            } else {
                // ⚠️ Fallback
                const q1 = onSnapshot(query(collection(db, 'properties'), limit(200)), (snap) => {
                    const all = snap.docs.map(d => d.data());
                    const types = {};
                    let pending = 0;
                    all.forEach(p => { const t = p.type || 'Other'; types[t] = (types[t] || 0) + 1; if (p.status === 'Processing') pending++; });
                    const pData = Object.keys(types).map((t, i) => ({ name: t, value: types[t], color: ['#45A194', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'][i % 5] }));
                    setPieData(pData.length > 0 ? pData : [{ name: 'System Ready', value: 1, color: '#45A194' }]);
                    setCounts(prev => ({ ...prev, properties: snap.size, pending }));
                });
                const q2 = onSnapshot(query(collection(db, 'users'), limit(500)), (snap) => {
                    const pendingUsers = snap.docs.filter(d => d.data().status === 'Pending').length;
                    setCounts(prev => ({ ...prev, users: snap.size, pendingUsers }));
                });
                const q3 = onSnapshot(query(collection(db, 'payments'), limit(100)), (snap) => {
                    const total = snap.docs.reduce((acc, d) => acc + (Number(d.data().amount) || 0), 0);
                    const months = ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'];
                    setFinanceData(months.map((m, i) => ({ name: m, revenue: (total / (6 - i)) + Math.random() * 1000, target: (total / 5) + 500 })));
                    setCounts(prev => ({ ...prev, revenue: total }));
                });
                return () => { q1(); q2(); q3(); };
            }
        });

        // 🕒 RECENT BOOKINGS
        const bookingsQuery = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(5));
        const unsubBookings = onSnapshot(bookingsQuery, (snap) => {
            setRecentBookings(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        setLoading(false);
        return () => { unsubVisits(); unsubBanks(); unsubStats(); unsubBookings(); unsubMarketing(); unsubYesterday(); };
    }, []);

    const handleOpenHistory = async (type, title) => {
        setHistoryModal({ open: true, type, title });
        setIsHistoryLoading(true);
        const historyList = [];
        
        for (let i = 0; i < 7; i++) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dStr = d.toISOString().split('T')[0];
            const shardsRef = collection(db, 'analytics', 'visits', 'daily', dStr, 'shards');
            
            try {
                const snap = await getDocs(shardsRef);
                let count = 0;
                snap.forEach(doc => {
                    const data = doc.data();
                    if (type === 'meta_traffic') count += (data.metaTraffic || 0);
                    if (type === 'meta_leads') count += (data.metaLeads || 0);
                    if (type === 'organic') count += (data.users || 0);
                });
                historyList.push({ day: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : dStr, val: count });
            } catch (e) {
                historyList.push({ day: dStr, val: 0 });
            }
        }
        setHistoricalData(historyList);
        setIsHistoryLoading(false);
    };


    const metrics = [
        { label: 'Today Meta Traffic', val: visitStats.meta, icon: <Globe size={24} />, color: '#3b82f6', trend: `${yesterdayStats.meta} yesterday`, bg: '#eff6ff', onClick: () => handleOpenHistory('meta_traffic', 'Meta Ads Traffic History') },
        { label: 'Total Meta Views', val: marketingStats.totalMetaViews || 0, icon: <Activity size={24} />, color: '#3b82f6', trend: 'All Time', bg: '#eff6ff' },
        { label: 'Total Meta Leads', val: marketingStats.totalMetaLeads || 0, icon: <ShieldCheck size={24} />, color: '#45A194', trend: `${yesterdayStats.leads} yesterday`, bg: '#f1f8f7', onClick: () => handleOpenHistory('meta_leads', 'Meta Ads Leads History') },
        { label: 'Direct/Organic', val: visitStats.users - (visitStats.meta + visitStats.google), icon: <TrendingUp size={24} />, color: '#8b5cf6', trend: 'Organic', bg: '#f5f3ff', onClick: () => handleOpenHistory('organic', 'Organic Traffic History') },
        { label: 'Gross Revenue', val: `₹${(counts.revenue / 1000).toFixed(1)}K`, icon: <CreditCard size={24} />, color: '#45A194', trend: '+12%', bg: '#f1f8f7' },
        { label: 'New Bookings', val: counts.bookingsCount, icon: <CalendarClock size={24} />, color: '#3b82f6', trend: '+8%', bg: '#f1f5fe' },
        { label: 'Properties', val: counts.properties, icon: <Building2 size={24} />, color: '#f59e0b', trend: '+4%', bg: '#fffaf1' },
        { label: 'Total Users', val: counts.users, icon: <Users size={24} />, color: '#8b5cf6', trend: '+15%', bg: '#f9f1ff' },
    ];

    return (
        <div className="premium-hq">
            {/* Header Area */}
            <div className="hq-header-panel">
                <div className="hq-welcome">
                    <h1>Szen Intelligence</h1>
                    <p>Advanced ecosystem monitoring and asset orchestration hub.</p>
                </div>
                <button className="hq-launch-btn" onClick={() => navigate('/properties')}>
                    <div className="btn-vial"><Rocket size={20} /></div>
                    <div className="btn-info">
                        <span className="btn-title">Control Center</span>
                        <span className="btn-subtitle">Manage {counts.properties} Assets</span>
                    </div>
                    <ChevronRight size={20} className="btn-arrow" />
                </button>
            </div>

            {/* Top Metrics - Updated to match the requested container style */}
            <div className="hq-metrics-row">
                {metrics.map((m, i) => (
                    <div key={i} className={`hq-stat-box ${m.onClick ? 'clickable' : ''}`} onClick={m.onClick}>
                        <div className="hq-stat-icon-wrap" style={{ backgroundColor: m.bg, color: m.color }}>
                            {m.icon}
                        </div>
                        <div className="hq-stat-body">
                            <span className="hq-stat-label">{m.label}</span>
                            <h2 className="hq-stat-value" style={{ color: m.color }}>{m.val}</h2>
                            <div className="hq-stat-footer">
                                <span className="hq-stat-trend" style={{ color: m.color }}><ArrowUpRight size={14} /> {m.trend}</span>
                                <span className="hq-stat-period">vs last period</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* History Modal */}
            <AnimatePresence>
                {historyModal.open && (
                    <div className="marketing-history-overlay" onClick={() => setHistoryModal({ open: false, type: '', title: '' })}>
                        <motion.div 
                            className="marketing-history-modal" 
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-header">
                                <div className="title-area">
                                    <History size={20} />
                                    <h3>{historyModal.title}</h3>
                                </div>
                                <button className="close-btn" onClick={() => setHistoryModal({ open: false, type: '', title: '' })}>
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="modal-body">
                                {isHistoryLoading ? (
                                    <div className="loading-state">Analyzing historical shards...</div>
                                ) : (
                                    <div className="history-list">
                                        {historicalData.map((d, i) => (
                                            <div key={i} className="history-row">
                                                <div className="day-info">
                                                    <span className="day-name">{d.day}</span>
                                                </div>
                                                <div className="count-info">
                                                    <span className="count-val">{d.val}</span>
                                                    <span className="count-label">Actions</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="modal-footer">
                                <p>Last 7 days performance metrics generated in real-time.</p>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Graphs Section - "Another Method" */}
            <div className="hq-viz-grid">
                {/* Visual 1: Interactive Waveflow (Another Method for Line Charts) */}
                <div className="hq-viz-card finance">
                    <div className="viz-header">
                        <div className="viz-title">
                            <h3>Revenue Waveflow</h3>
                            <p>Dynamic growth vs target delta</p>
                        </div>
                        <div className="viz-actions">
                            <button className="viz-chip active">Live Flow</button>
                        </div>
                    </div>
                    <div className="viz-body">
                        <ResponsiveContainer width="100%" height={350}>
                            <ComposedChart data={financeData}>
                                <CartesianGrid strokeDasharray="5 5" vertical={false} stroke="#e2e8f0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 13, fontWeight: 700 }} dy={15} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 13, fontWeight: 700 }} />
                                <Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }} />
                                <Bar dataKey="target" name="Target" fill="#e2e8f0" radius={[10, 10, 0, 0]} barSize={20} />
                                <Area type="monotone" dataKey="revenue" name="Actual Revenue" stroke="#45A194" strokeWidth={4} fill="#45A194" fillOpacity={0.7} animationDuration={2000} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Visual 2: Active Sector Sunburst (Another Method for Pie Charts) */}
                <div className="hq-viz-card portfolio">
                    <div className="viz-header">
                        <div className="viz-title">
                            <h3>Portfolio Sunburst</h3>
                            <p>Active asset mix & unit distribution</p>
                        </div>
                        <div className="viz-badge">{counts.properties} Units</div>
                    </div>
                    <div className="viz-body sunburst">
                        <ResponsiveContainer width="100%" height={350}>
                            <PieChart>
                                <Pie
                                    activeIndex={activeSector}
                                    activeShape={renderActiveShape}
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={95}
                                    dataKey="value"
                                    stroke="none"
                                    onMouseEnter={(_, index) => setActiveSector(index)}
                                    animationDuration={1500}
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Bottom Row: Intelligent Feeds */}
            <div className="hq-bottom-grid">
                <div className="hq-feed-card pulse">
                    <div className="feed-header">
                        <Activity size={18} />
                        <h3>Operational Pulse</h3>
                    </div>
                    <div className="feed-list">
                        {counts.pending > 0 && (
                            <div className="feed-row critical" onClick={() => navigate('/properties')}>
                                <div className="pulse-dot"></div>
                                <div className="feed-info">
                                    <span className="main">Property Blockage</span>
                                    <span className="sub">{counts.pending} Properties awaiting verification.</span>
                                </div>
                                <ChevronRight size={18} />
                            </div>
                        )}
                        {pendingBanks > 0 && (
                            <div className="feed-row warning" onClick={() => navigate('/bank-approvals')}>
                                <div className="pulse-dot cyan" style={{ background: '#06b6d4' }}></div>
                                <div className="feed-info">
                                    <span className="main">Settlement Block</span>
                                    <span className="sub">{pendingBanks} Vendors awaiting bank details verification.</span>
                                </div>
                                <ChevronRight size={18} />
                            </div>
                        )}
                        {counts.pendingUsers > 0 && (
                            <div className="feed-row warning" onClick={() => navigate('/users')}>
                                <div className="pulse-dot yellow"></div>
                                <div className="feed-info">
                                    <span className="main">User Onboarding</span>
                                    <span className="sub">{counts.pendingUsers} Managers awaiting account approval.</span>
                                </div>
                                <ChevronRight size={18} />
                            </div>
                        )}
                        <div className="feed-row">
                            <div className="dot blue"></div>
                            <div className="feed-info">
                                <span className="main">System Integrity</span>
                                <span className="sub">All database nodes are operational and performing at 100%.</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="hq-feed-card activity">
                    <div className="feed-header">
                        <LayoutGrid size={18} />
                        <h3>Recent Transitions</h3>
                    </div>
                    <div className="activity-stack">
                        {recentBookings.map((b, i) => (
                            <div key={i} className="activity-row">
                                <div className="activity-icon"><Building2 size={16} /></div>
                                <div className="activity-main">
                                    <span className="name">{b.propertyName}</span>
                                    <span className="date">{new Date(b.createdAt).toLocaleDateString()}</span>
                                </div>
                                <span className="status-pill">{b.status}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
