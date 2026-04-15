import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { apiGet } from "../api/api";

const ITEMS_PER_PAGE = 30;

const initialState = {
    near_expiry: [],
    low_stock: [],
    controlled_attention: [],
    note: "Initializing system scan...",
};

function normalizeAlerts(response) {
    if (!response) return { ...initialState, note: "No response from server." };
    const data = response.data || response;

    if (typeof data !== "object" || !data.near_expiry) {
        return { ...initialState, note: "Server returned unexpected format." };
    }

    return {
        near_expiry: Array.isArray(data.near_expiry) ? data.near_expiry : [],
        low_stock: Array.isArray(data.low_stock) ? data.low_stock : [],
        controlled_attention: Array.isArray(data.controlled_attention) ? data.controlled_attention : [],
        note: data.note || "Scan complete.",
    };
}

function Alerts() {
    const navigate = useNavigate();
    const [alerts, setAlerts] = useState(initialState);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);

    // Pagination states for each section
    const [pages, setPages] = useState({ expiry: 1, stock: 1, controlled: 1 });

    const fetchAlerts = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const response = await apiGet("/alerts/");
            setAlerts(normalizeAlerts(response));
            // Reset pages on refresh
            setPages({ expiry: 1, stock: 1, controlled: 1 });
        } catch (err) {
            setError(err?.response?.data?.detail || "System Error: Connection to Alerts API failed.");
            setAlerts({ ...initialState, note: "Connection error." });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAlerts();
    }, [refreshKey, fetchAlerts]);

    const calculateDaysLeft = (dateString) => {
        if (!dateString) return null;
        const diff = new Date(dateString) - new Date();
        return Math.ceil(diff / (1000 * 60 * 60 * 24));
    };

    const handlePageChange = (section, newPage) => {
        setPages(prev => ({ ...prev, [section]: newPage }));
    };

    return (
        <div style={{ maxWidth: "1400px", margin: "2rem auto", padding: "1.5rem", fontFamily: 'Inter, sans-serif', color: '#2d3748' }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
                <div>
                    <h2 style={{ margin: 0, color: '#1a202c' }}>Pharmacy Intelligence Alerts</h2>
                    <p style={{ margin: '5px 0 0 0', color: "#718096", fontSize: '14px' }}>{alerts.note}</p>
                </div>

                <div style={{ display: "flex", gap: "12px" }}>
                    <button onClick={() => navigate("/checklist")} style={secondaryBtnStyle}>📋 Audit Checklist</button>
                    <button onClick={() => setRefreshKey(k => k + 1)} disabled={loading} style={{ ...primaryBtnStyle, background: loading ? "#cbd5e0" : "#3182ce" }}>
                        {loading ? "Scanning..." : "Refresh Alerts"}
                    </button>
                </div>
            </div>

            {error && <div style={errorStyle}><strong>Error:</strong> {error}</div>}

            {!loading && (
                <>
                    <AlertSection
                        title="Near Expiry Risks"
                        color="#e67e22"
                        data={alerts.near_expiry}
                        type="expiry"
                        calcDays={calculateDaysLeft}
                        emptyMessage="No immediate expiry risks found."
                        currentPage={pages.expiry}
                        onPageChange={(p) => handlePageChange('expiry', p)}
                    />
                    <AlertSection
                        title="Stock Replenishment"
                        color="#3182ce"
                        data={alerts.low_stock}
                        type="stock"
                        emptyMessage="All stock levels are currently healthy."
                        currentPage={pages.stock}
                        onPageChange={(p) => handlePageChange('stock', p)}
                    />
                    <AlertSection
                        title="Controlled Substances (DDA)"
                        color="#c53030"
                        data={alerts.controlled_attention}
                        type="controlled"
                        calcDays={calculateDaysLeft}
                        emptyMessage="No controlled substances require urgent attention."
                        currentPage={pages.controlled}
                        onPageChange={(p) => handlePageChange('controlled', p)}
                    />
                </>
            )}
        </div>
    );
}

function AlertSection({ title, color, data, type, calcDays, emptyMessage, currentPage, onPageChange }) {
    if (!data || data.length === 0) {
        return (
            <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ color, borderLeft: `4px solid ${color}`, paddingLeft: '12px' }}>{title}</h3>
                <div style={emptyCardStyle}>{emptyMessage}</div>
            </div>
        );
    }

    // Pagination Logic
    const totalPages = Math.ceil(data.length / ITEMS_PER_PAGE);
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const paginatedData = data.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    return (
        <section style={{ marginBottom: "3rem" }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
                <h3 style={{ color, borderLeft: `4px solid ${color}`, paddingLeft: '12px', margin: 0 }}>{title} ({data.length})</h3>
                {totalPages > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            disabled={currentPage === 1}
                            onClick={() => onPageChange(currentPage - 1)}
                            style={pageButtonStyle}
                        >
                            Prev
                        </button>
                        <span style={{ fontSize: '13px', color: '#718096' }}>Page {currentPage} of {totalPages}</span>
                        <button
                            disabled={currentPage === totalPages}
                            onClick={() => onPageChange(currentPage + 1)}
                            style={pageButtonStyle}
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>

            <div style={tableWrapperStyle}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                        <tr style={{ background: "#f7fafc", textAlign: 'left' }}>
                            <th style={thStyle}>Brand Name</th>
                            <th style={thStyle}>Batch</th>
                            <th style={thStyle}>System Qty</th>
                            <th style={thStyle}>Expiry</th>
                            <th style={thStyle}>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedData.map((item) => {
                            const days = calcDays ? calcDays(item.expiry_date) : null;
                            const statusLabel = type === 'stock' ? `Reorder (Min: ${item.reorder_level})` : (days <= 0 ? "EXPIRED" : `${days} Days`);

                            return (
                                <tr key={item.id} style={{ borderBottom: "1px solid #edf2f7" }}>
                                    <td style={{ ...tdStyle, fontWeight: '600' }}>{item.brand_name}</td>
                                    <td style={tdStyle}>{item.batch_number}</td>
                                    <td style={tdStyle}>{item.quantity} units</td>
                                    <td style={tdStyle}>{item.expiry_date}</td>
                                    <td style={tdStyle}>
                                        <span style={{ ...badgeStyle, color, background: `${color}10` }}>{statusLabel}</span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

// Styles
const thStyle = { padding: "1rem", fontSize: '11px', color: '#718096', textTransform: 'uppercase', letterSpacing: '0.05em' };
const tdStyle = { padding: "1rem", fontSize: '14px', color: '#2d3748' };
const badgeStyle = { padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' };
const tableWrapperStyle = { overflowX: "auto", background: "white", borderRadius: "8px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)", border: "1px solid #e2e8f0" };
const emptyCardStyle = { padding: '2rem', textAlign: 'center', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e0', color: '#718096' };
const errorStyle = { padding: '1rem', background: '#fff5f5', color: '#c53030', borderRadius: '6px', marginBottom: '1.5rem', border: '1px solid #feb7b7' };
const primaryBtnStyle = { padding: "0.8rem 1.5rem", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: '600' };
const secondaryBtnStyle = { padding: "0.8rem 1.5rem", background: "white", border: "1px solid #cbd5e0", borderRadius: "6px", cursor: "pointer", color: '#4a5568', fontWeight: '600' };
const pageButtonStyle = {
    padding: '4px 12px',
    fontSize: '12px',
    background: 'white',
    border: '1px solid #e2e8f0',
    borderRadius: '4px',
    cursor: 'pointer',
    color: '#4a5568'
};

export default Alerts;