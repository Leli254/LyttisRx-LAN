import React, { useState, useMemo } from "react";
import {
    XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "../api/api";

// --- UTILS & CONSTANTS ---
const COLORS = ["#3182ce", "#38a169", "#d69e2e", "#e53e3e", "#805ad5"];
const DATE_PRESETS = [
    { label: "Today", days: 0 },
    { label: "Yesterday", days: 1 },
    { label: "Last 7 Days", days: 7 },
    { label: "This Month", days: 30 },
];

const formatCurrency = (val) => `KES ${Number(val || 0).toLocaleString()}`;

/**
 * Helper to download PDF blobs from the API
 */
const downloadPDF = async (endpoint, filename) => {
    try {
        const token = localStorage.getItem('access_token');
        const baseUrl = import.meta.env.VITE_API_URL || "";
        const fullUrl = `${baseUrl}${endpoint}`;

        const response = await fetch(fullUrl, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Accept': 'application/pdf'
            }
        });

        if (!response.ok) throw new Error('Failed to generate PDF report');

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        // Open in new tab or download
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();

        // Cleanup
        setTimeout(() => {
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        }, 100);
    } catch (err) {
        console.error("PDF Export Error:", err);
        alert("Could not generate PDF. Please check backend connection.");
    }
};

// --- CUSTOM HOOK: SALES INTELLIGENCE ---
function useSalesIntelligence(filters, isAdmin) {
    const path = isAdmin ? "/analytics/admin/overview" : "/analytics/my-sales";

    return useQuery({
        queryKey: ["sales-intelligence", filters, isAdmin],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (filters.user_id) params.append("user_id", filters.user_id);
            params.append("start_date", filters.start_date);
            params.append("end_date", filters.end_date);

            return await apiGet(`${path}?${params.toString()}`);
        },
        placeholderData: (previousData) => previousData,
        staleTime: 60000,
    });
}

export default function SalesReports() {
    const role = localStorage.getItem("user_role");
    const isAdmin = role === "admin";
    const todayStr = new Date().toISOString().split('T')[0];

    const [filters, setFilters] = useState({
        user_id: "",
        start_date: todayStr,
        end_date: todayStr,
    });

    const { data: stats, isLoading, isError, refetch } = useSalesIntelligence(filters, isAdmin);

    const intelligence = useMemo(() => {
        if (!stats) return { atv: 0, profitMargin: 0 };
        const revenue = stats.revenue || 0;
        const txCount = stats.transaction_count || stats.count || 0;
        const profit = stats.profit || 0;

        return {
            atv: txCount > 0 ? revenue / txCount : 0,
            profitMargin: revenue > 0 ? (profit / revenue) * 100 : 0,
        };
    }, [stats]);

    const handlePreset = (days) => {
        const now = new Date();
        const end = now.toISOString().split('T')[0];
        const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        setFilters(prev => ({ ...prev, start_date: start, end_date: end }));
    };

    const handleExportPDF = () => {
        const params = new URLSearchParams({
            format: "pdf", // Explicitly requesting PDF
            start_date: filters.start_date,
            end_date: filters.end_date
        });

        downloadPDF(`/api/analytics/export-report?${params.toString()}`, `Sales_Report_${filters.start_date}.pdf`);
    };

    if (isError) return <div style={errorState}>Error loading intelligence data. <button onClick={() => refetch()}>Retry</button></div>;

    return (
        <div style={containerStyle}>
            <header style={headerStyle}>
                <div>
                    <h2 style={titleStyle}>{isAdmin ? "Pharmacy Intelligence" : "My Performance"}</h2>
                    <p style={subtitleStyle}>Interactive data visualization and records</p>
                </div>

                <div style={filterPanel}>
                    <div style={presetGroup}>
                        {DATE_PRESETS.map(p => {
                            const isSelected = filters.start_date === new Date(new Date().getTime() - p.days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
                            return (
                                <button key={p.label} onClick={() => handlePreset(p.days)} style={isSelected ? activePresetBtn : presetBtn}>
                                    {p.label}
                                </button>
                            );
                        })}
                    </div>
                    <div style={inputGroup}>
                        <div style={dateInputWrapper}>
                            <span style={inputLabel}>From:</span>
                            <input type="date" value={filters.start_date} onChange={e => setFilters({ ...filters, start_date: e.target.value })} style={inputStyle} />
                        </div>
                        <div style={dateInputWrapper}>
                            <span style={inputLabel}>To:</span>
                            <input type="date" value={filters.end_date} onChange={e => setFilters({ ...filters, end_date: e.target.value })} style={inputStyle} />
                        </div>
                    </div>
                </div>
            </header>

            {/* KPI Section */}
            <div style={statsGrid}>
                <KPIItem label="Total Revenue" value={formatCurrency(stats?.revenue)} color="#3182ce" loading={isLoading} />
                {isAdmin && <KPIItem label="Gross Profit" value={formatCurrency(stats?.profit)} color="#38a169" loading={isLoading} />}
                <KPIItem label="Avg. Sale (ATV)" value={formatCurrency(intelligence.atv)} color="#805ad5" loading={isLoading} />
                <KPIItem label="Total Transactions" value={stats?.transaction_count || stats?.count || 0} color="#718096" loading={isLoading} />
            </div>

            {/* Chart Section */}
            <div style={chartsWrapper}>
                <div style={{ ...chartCard, flex: 2, minWidth: '300px' }}>
                    <h4 style={chartTitle}>Revenue Performance Trend</h4>
                    <div style={chartContainer}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats?.chart_data || []}>
                                <defs>
                                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3182ce" stopOpacity={0.15} />
                                        <stop offset="95%" stopColor="#3182ce" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="date" fontSize={11} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} />
                                <YAxis fontSize={11} tickLine={false} axisLine={false} tick={{ fill: '#64748b' }} />
                                <Tooltip contentStyle={tooltipStyle} />
                                <Area type="monotone" dataKey="sales" stroke="#3182ce" fillOpacity={1} fill="url(#colorSales)" strokeWidth={3} name="Revenue" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {isAdmin && (
                    <div style={{ ...chartCard, flex: 1, minWidth: '300px' }}>
                        <h4 style={chartTitle}>Profit Contribution by Brand</h4>
                        <div style={chartContainer}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={stats?.pie_data || []} innerRadius={60} outerRadius={85} paddingAngle={8} dataKey="value" stroke="none">
                                        {stats?.pie_data?.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

            {/* Records Section */}
            <section style={tableSection}>
                <div style={tableHeader}>
                    <h3 style={sectionTitle}>Detailed Sales Records</h3>
                    <div style={tableActions}>
                        <button onClick={handleExportPDF} style={exportBtn}>📄 Generate PDF Report</button>
                    </div>
                </div>
                <div style={tableWrapper}>
                    <table style={tableStyle}>
                        <thead>
                            <tr>
                                <th style={thStyle}>Time</th>
                                <th style={thStyle}>Receipt #</th>
                                <th style={thStyle}>Client / Patient</th>
                                <th style={thStyle}>Total Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            {stats?.records?.length > 0 ? stats.records.map((tx) => (
                                <tr key={tx.id} style={trStyle}>
                                    <td style={tdStyle}>{new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                    <td style={{ ...tdStyle, fontWeight: 'bold' }}>{tx.receipt_number}</td>
                                    <td style={tdStyle}>{tx.client_name || "Client"}</td>
                                    <td style={{ ...tdStyle, fontWeight: "800", color: "#1e293b" }}>{formatCurrency(tx.total_amount)}</td>
                                </tr>
                            )) : (
                                <tr><td colSpan="4" style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>No records found for this period</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

const KPIItem = ({ label, value, color, loading }) => (
    <div style={{ ...cardStyle, borderTop: `4px solid ${color}` }}>
        <span style={labelStyle}>{label}</span>
        <h3 style={valStyle}>{loading ? "..." : value}</h3>
    </div>
);

// --- STYLING ---
const containerStyle = { padding: "2rem", backgroundColor: "#f1f5f9", minHeight: "100vh", fontFamily: 'system-ui, sans-serif' };
const headerStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2.5rem", flexWrap: "wrap", gap: '1rem' };
const titleStyle = { fontSize: "26px", fontWeight: "900", color: "#0f172a", margin: 0 };
const subtitleStyle = { fontSize: "14px", color: "#64748b", margin: '5px 0 0 0' };
const filterPanel = { display: "flex", flexDirection: "column", gap: "12px", alignItems: "flex-end" };
const presetGroup = { display: "flex", gap: "10px", backgroundColor: '#e2e8f0', padding: '5px', borderRadius: '10px' };
const presetBtn = { padding: "8px 16px", backgroundColor: "transparent", border: "none", borderRadius: "8px", fontSize: "12px", fontWeight: 'bold', cursor: "pointer", color: "#475569" };
const activePresetBtn = { ...presetBtn, backgroundColor: "#1e293b", color: "#ffffff", boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' };
const inputGroup = { display: "flex", gap: "15px" };
const dateInputWrapper = { display: 'flex', alignItems: 'center', gap: '8px' };
const inputLabel = { fontSize: '12px', fontWeight: 'bold', color: '#64748b' };
const inputStyle = { padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e0", fontSize: "13px", outline: 'none', backgroundColor: 'white' };
const statsGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "25px", marginBottom: "2.5rem" };
const cardStyle = { padding: "1.5rem", background: "white", borderRadius: "16px", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)" };
const labelStyle = { fontSize: "12px", color: "#64748b", fontWeight: "800", textTransform: "uppercase" };
const valStyle = { fontSize: "28px", fontWeight: "900", color: "#1e293b", marginTop: "10px" };
const chartsWrapper = { display: "flex", gap: "25px", flexWrap: "wrap" };
const chartCard = { background: "white", padding: "1.5rem", borderRadius: "20px", boxShadow: "0 10px 15px -3px rgba(0,0,0,0.05)" };
const chartTitle = { fontSize: "16px", fontWeight: "800", color: "#1e293b", marginBottom: "1.5rem" };
const chartContainer = { height: "320px", width: "100%" };
const tooltipStyle = { borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' };
const tableSection = { marginTop: "3rem" };
const tableHeader = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" };
const sectionTitle = { fontSize: "20px", fontWeight: "800", color: '#0f172a' };
const tableActions = { display: "flex", gap: "10px" };
const tableWrapper = { background: "white", borderRadius: "16px", border: "1px solid #e2e8f0", overflow: "hidden" };
const tableStyle = { width: "100%", borderCollapse: "collapse" };
const thStyle = { padding: "15px 20px", textAlign: "left", backgroundColor: "#f8fafc", color: "#475569", fontSize: "12px", fontWeight: "800" };
const tdStyle = { padding: "18px 20px", fontSize: "14px", color: "#334155", borderBottom: '1px solid #f1f5f9' };
const trStyle = { transition: '0.2s' };
const printBtn = { backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0", padding: "8px 12px", borderRadius: "8px", cursor: "pointer", fontSize: '12px', fontWeight: 'bold' };
const exportBtn = { padding: "10px 20px", backgroundColor: "#1e293b", color: "white", borderRadius: "10px", border: "none", cursor: "pointer", fontSize: "13px", fontWeight: 'bold' };
const errorState = { padding: "4rem", textAlign: "center", color: "#e11d48", fontWeight: 'bold' };