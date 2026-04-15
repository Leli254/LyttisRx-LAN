import React, { useEffect, useState, useCallback } from "react";
import { apiGet } from "../api/api";

function Audit() {
    const role = localStorage.getItem("role")?.toLowerCase();
    const isAdmin = role === "admin";

    const [view, setView] = useState("inventory");
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    // --- Pagination State ---
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 15;

    // ✅ Helper to safely parse dates
    const formatDate = (row) => {
        const rawDate = row.created_at || row.timestamp || row.date;
        if (!rawDate) return "N/A";
        const parsed = new Date(rawDate);
        return isNaN(parsed.getTime()) ? "Invalid Date" : parsed.toLocaleString();
    };

    const loadData = useCallback(async () => {
        if (!isAdmin) return;
        setLoading(true);
        setError("");
        try {
            const endpoint = view === "inventory" ? "/audit/inventory" : "/audit/sales";
            const params = {};
            if (startDate) params.start_date = startDate;
            if (endDate) params.end_date = endDate;

            const responseData = await apiGet(endpoint, params);
            setData(responseData || []);
            setCurrentPage(1); // Reset to page 1 on view change or filter
        } catch (err) {
            setError(err?.status === 403 ? "Admin privileges required." : "Fetch failed.");
        } finally {
            setLoading(false);
        }
    }, [view, isAdmin, startDate, endDate]);

    useEffect(() => { loadData(); }, [loadData]);

    // --- Reprint Receipt ---
    const handleReprint = (txId) => {
        try {
            const token = localStorage.getItem("access_token");
            const baseUrl = window.location.origin;
            const downloadUrl = `${baseUrl}/api/audit/reprint/${txId}?token=${token}`;

            const link = document.createElement("a");
            link.href = downloadUrl;
            link.setAttribute("download", `Receipt_${txId}.pdf`);
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                link.remove();
            }, 1000);

        } catch (err) {
            alert("Reprint failed.");
        }
    };

    // --- Pagination Logic ---
    const totalPages = Math.ceil(data.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = data.slice(indexOfFirstItem, indexOfLastItem);

    if (!isAdmin) return <div style={{ padding: "100px", textAlign: "center" }}><h2>Access Denied</h2></div>;

    return (
        <div style={{ maxWidth: "1300px", margin: "2rem auto", padding: "20px", fontFamily: 'sans-serif' }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: 'center', marginBottom: "30px" }}>
                <div>
                    <h2 style={{ margin: 0, color: '#1e293b' }}>Audit Control Panel</h2>
                    <p style={{ color: '#64748b', fontSize: '14px', marginTop: '5px' }}>Tracking system movements and financial history</p>
                </div>
                <div style={{ display: "flex", gap: "10px", alignItems: 'center' }}>
                    <div style={toggleGroup}>
                        <button onClick={() => setView("inventory")} style={view === "inventory" ? activeBtn : inactiveBtn}>Inventory Logs</button>
                        <button onClick={() => setView("sales")} style={view === "sales" ? activeBtn : inactiveBtn}>Full Sales History</button>
                    </div>
                </div>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); loadData(); }} style={{ display: 'flex', gap: '10px', marginBottom: "25px", alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <label style={labelStyle}>From:</label>
                    <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <label style={labelStyle}>To:</label>
                    <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={inputStyle} />
                </div>
                <button type="submit" style={applyBtn}>Filter Logs</button>
                {(startDate || endDate) && (
                    <button type="button" onClick={() => { setStartDate(""); setEndDate(""); }} style={clearBtn}>Clear</button>
                )}
            </form>

            {loading ? <p style={{ textAlign: 'center', padding: '60px', color: '#64748b', fontWeight: 'bold' }}>Loading audit records...</p> : (
                <>
                    <div style={tableContainer}>
                        <table style={{ width: "100%", borderCollapse: 'collapse' }}>
                            <thead style={{ background: '#f8fafc' }}>
                                <tr>
                                    <th style={thStyle}>Date / Time</th>
                                    <th style={thStyle}>{view === "inventory" ? "Item" : "Receipt #"}</th>
                                    <th style={thStyle}>{view === "inventory" ? "Movement" : "Patient"}</th>
                                    <th style={thStyle}>{view === "inventory" ? "Change" : "Total"}</th>
                                    <th style={thStyle}>User</th>
                                    {view === "sales" && <th style={thStyle}>Action</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {currentItems.map((row, i) => (
                                    <tr key={i} style={trStyle}>
                                        <td style={tdStyle}>{formatDate(row)}</td>
                                        <td style={tdStyle}>
                                            <span style={{ fontWeight: '600' }}>
                                                {view === "inventory"
                                                    ? (row.drug?.product?.brand_name || row.drug_name || "Unknown Item")
                                                    : row.receipt_number}
                                            </span>
                                        </td>
                                        <td style={tdStyle}>
                                            {view === "inventory"
                                                ? <span style={badgeStyle(row.movement_type)}>{row.movement_type}</span>
                                                : (row.client_name || "Walk-in")}
                                        </td>
                                        <td style={tdStyle}>
                                            {view === "inventory"
                                                ? <span style={{ color: row.quantity_changed < 0 ? '#dc2626' : '#059669', fontWeight: 'bold' }}>
                                                    {row.quantity_changed > 0 ? `+${row.quantity_changed}` : row.quantity_changed}
                                                </span>
                                                : `KES ${parseFloat(row.total_amount || 0).toLocaleString()}`}
                                        </td>
                                        <td style={tdStyle}>{row.user?.username || row.username || "System"}</td>
                                        {view === "sales" && (
                                            <td style={tdStyle}>
                                                <button onClick={() => handleReprint(row.id)} style={printBtn}>Reprint</button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {data.length === 0 && (
                            <div style={{ padding: '60px', textAlign: 'center', color: '#94a3b8' }}>
                                No audit records found for the selected criteria.
                            </div>
                        )}
                    </div>

                    {totalPages > 1 && (
                        <div style={paginationContainer}>
                            <button
                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                disabled={currentPage === 1}
                                style={{ ...navBtnStyle, opacity: currentPage === 1 ? 0.5 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                            >
                                &larr; Previous
                            </button>

                            <span style={pageIndicatorStyle}>
                                Page <strong>{currentPage}</strong> of {totalPages}
                            </span>

                            <button
                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                disabled={currentPage === totalPages}
                                style={{ ...navBtnStyle, opacity: currentPage === totalPages ? 0.5 : 1, cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
                            >
                                Next &rarr;
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

// --- Styles ---
const badgeStyle = (type) => {
    const isNegative = ["DISPENSE", "SALE", "ADJUST_DOWN", "EXPIRED"].includes(type);
    return {
        padding: "4px 10px",
        borderRadius: "20px",
        fontSize: "11px",
        fontWeight: "bold",
        background: isNegative ? "#fee2e2" : "#dcfce7",
        color: isNegative ? "#991b1b" : "#166534",
        display: 'inline-block'
    };
};

const toggleGroup = { display: 'flex', background: '#f1f5f9', padding: '4px', borderRadius: '8px' };
const activeBtn = { padding: '8px 20px', background: 'white', color: '#1e293b', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' };
const inactiveBtn = { padding: '8px 20px', background: 'transparent', color: '#64748b', border: 'none', borderRadius: '6px', cursor: 'pointer' };
const inputStyle = { padding: '9px', borderRadius: '6px', border: '1px solid #e2e8f0', outline: 'none', color: '#1e293b' };
const labelStyle = { fontSize: '13px', fontWeight: 'bold', color: '#475569' };

const applyBtn = { padding: '10px 20px', background: '#059669', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' };
const clearBtn = { background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', textDecoration: 'underline', fontSize: '13px' };

const tableContainer = { background: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' };
const thStyle = { padding: '15px', textAlign: 'left', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid #f1f5f9' };
const tdStyle = { padding: '15px', fontSize: '14px', color: '#334155' };
const trStyle = { borderBottom: '1px solid #f1f5f9' };

const printBtn = { background: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' };

const paginationContainer = { display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '30px', gap: '20px' };
const pageIndicatorStyle = { fontSize: '14px', color: '#4a5568' };
const navBtnStyle = {
    background: '#059669',
    color: 'white',
    border: 'none',
    padding: '10px 25px',
    borderRadius: '6px',
    fontWeight: 'bold',
    fontSize: '14px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    transition: 'background 0.2s'
};

export default Audit;