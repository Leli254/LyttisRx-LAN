import React, { useState, useEffect, useCallback } from "react";
import { apiGet } from "../api/api";

const PurchasesReport = () => {
    const [purchases, setPurchases] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [isDownloading, setIsDownloading] = useState(false);

    // --- Role Check (Updated to match GenericsList criteria) ---
    const userRole = localStorage.getItem("role")?.toLowerCase();
    const isAdmin = userRole === "admin";

    // --- Pagination State ---
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [stockData, supplierData] = await Promise.all([
                apiGet("/stock/"),
                apiGet("/stock/suppliers")
            ]);
            setPurchases(stockData || []);
            setSuppliers(supplierData || []);
        } catch (err) {
            setError("Failed to load purchase records.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const getSupplierName = (id) => {
        const sup = suppliers.find(s => s.id === id);
        return sup ? sup.name : "Unknown / Deleted";
    };

    // Filter Logic
    const filtered = purchases.filter(item =>
        item.brand_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.batch_number.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // --- Pagination Logic ---
    const totalPages = Math.ceil(filtered.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filtered.slice(indexOfFirstItem, indexOfLastItem);

    const handleSearchChange = (e) => {
        setSearchTerm(e.target.value);
        setCurrentPage(1);
    };

    // Global Totals
    const totalCostValue = filtered.reduce((acc, item) => acc + (item.buying_price * item.quantity), 0);
    const totalUnits = filtered.reduce((acc, item) => acc + item.quantity, 0);

    // --- Download Handler ---
    const handleDownloadReport = () => {
        try {
            setIsDownloading(true);

            // Get the token using the key established in your auth flow
            const token = localStorage.getItem("access_token");

            // Construct URL using window location for current environment
            const baseUrl = window.location.origin;
            const downloadUrl = `${baseUrl}/api/stock/purchases/download?token=${token}`;

            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', `Purchases_Report_${new Date().toISOString().split('T')[0]}.pdf`);

            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                link.remove();
                setIsDownloading(false);
            }, 1000);

        } catch (err) {
            console.error("Download Error:", err);
            setIsDownloading(false);
            alert("Failed to initiate download.");
        }
    };

    if (loading) return <div style={{ padding: "60px", textAlign: "center", color: '#4a5568', fontWeight: 'bold' }}>Loading financial data...</div>;

    return (
        <div style={{ maxWidth: "1200px", margin: "2rem auto", padding: "0 20px", fontFamily: 'sans-serif' }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "30px" }}>
                <div>
                    <h2 style={{ margin: 0, color: "#1e293b" }}>Purchases & Supplier Report</h2>
                    <p style={{ color: "#64748b", margin: "5px 0" }}>Financial overview of inventory acquisition</p>
                </div>

                {/* ADMIN ONLY BUTTON */}
                {isAdmin && (
                    <button
                        onClick={handleDownloadReport}
                        disabled={isDownloading}
                        style={{
                            ...printBtnStyle,
                            opacity: isDownloading ? 0.6 : 1,
                            cursor: isDownloading ? 'not-allowed' : 'pointer'
                        }}
                    >
                        {isDownloading ? "⌛ GENERATING..." : "Print Valuation (PDF)"}
                    </button>
                )}
            </header>

            {error && <div style={{ color: "#e53e3e", marginBottom: "20px", fontWeight: 'bold' }}>{error}</div>}

            {/* Summary Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "20px", marginBottom: "30px" }}>
                <div style={cardStyle}>
                    <span style={labelStyle}>Inventory Valuation (Cost)</span>
                    <h2 style={{ color: "#059669", margin: "10px 0" }}>KES {totalCostValue.toLocaleString()}</h2>
                </div>
                <div style={cardStyle}>
                    <span style={labelStyle}>Units in Stock</span>
                    <h2 style={{ color: "#1e293b", margin: "10px 0" }}>{totalUnits.toLocaleString()} Units</h2>
                </div>
                <div style={cardStyle}>
                    <span style={labelStyle}>Active Suppliers</span>
                    <h2 style={{ color: "#1e293b", margin: "10px 0" }}>{suppliers.length}</h2>
                </div>
            </div>

            <input
                type="text"
                placeholder="Search by brand or batch number..."
                style={searchStyle}
                value={searchTerm}
                onChange={handleSearchChange}
            />

            {/* Detailed Table */}
            <div style={tableWrapperStyle}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead style={{ background: "#f8fafc" }}>
                        <tr>
                            <th style={thStyle}>Brand Name</th>
                            <th style={thStyle}>Batch No.</th>
                            <th style={thStyle}>Supplier</th>
                            <th style={thStyle}>Expiry</th>
                            <th style={thStyle}>Qty</th>
                            <th style={thStyle}>Unit Cost</th>
                            <th style={thStyle}>Total Cost</th>
                        </tr>
                    </thead>
                    <tbody>
                        {currentItems.length > 0 ? currentItems.map((item) => (
                            <tr key={item.id} style={trStyle}>
                                <td style={tdStyle}><strong>{item.brand_name}</strong></td>
                                <td style={tdStyle}>{item.batch_number}</td>
                                <td style={tdStyle}>{getSupplierName(item.supplier_id)}</td>
                                <td style={tdStyle}>{item.expiry_date}</td>
                                <td style={tdStyle}>{item.quantity}</td>
                                <td style={tdStyle}>{item.buying_price.toLocaleString()}</td>
                                <td style={{ ...tdStyle, fontWeight: 'bold' }}>
                                    {(item.buying_price * item.quantity).toLocaleString()}
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan="7" style={{ padding: "40px", textAlign: "center", color: "#64748b" }}>
                                    No purchase records found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls */}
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
        </div>
    );
};

// --- Static Styles ---
const cardStyle = { padding: "20px", background: "white", borderRadius: "10px", border: "1px solid #e2e8f0", boxShadow: "0 2px 4px rgba(0,0,0,0.02)" };
const labelStyle = { fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b", fontWeight: "700" };
const thStyle = { textAlign: "left", padding: "12px 15px", color: "#475569", fontSize: "12px", textTransform: 'uppercase', borderBottom: "2px solid #e2e8f0" };
const tdStyle = { padding: "15px", fontSize: "14px", color: "#1e293b" };
const trStyle = { borderBottom: "1px solid #f1f5f9" };
const tableWrapperStyle = { background: "white", borderRadius: "12px", border: "1px solid #e2e8f0", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)", overflow: "hidden" };
const searchStyle = { width: '100%', padding: '14px', marginBottom: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', outline: 'none', fontSize: '16px', boxSizing: 'border-box' };

const printBtnStyle = {
    padding: "10px 25px",
    background: "#059669",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontWeight: "bold",
    boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
    transition: "all 0.2s"
};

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

export default PurchasesReport;