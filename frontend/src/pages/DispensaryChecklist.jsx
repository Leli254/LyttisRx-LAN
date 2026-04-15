import { useEffect, useState, useMemo } from "react";
import { apiGet, apiPost } from "../api/api";

function DispensaryChecklist() {
    const [items, setItems] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(true);
    const [reconciling, setReconciling] = useState(null);
    const [downloading, setDownloading] = useState(false);

    // --- PAGINATION STATE ---
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 15;

    const fetchChecklist = async () => {
        setLoading(true);
        try {
            const data = await apiGet("/alerts/");
            const combined = [
                ...(data.near_expiry || []),
                ...(data.low_stock || []),
                ...(data.controlled_attention || [])
            ];

            const uniqueMap = new Map();
            combined.forEach(item => uniqueMap.set(item.id, item));
            const uniqueItems = Array.from(uniqueMap.values());

            const itemsWithInput = uniqueItems.map(item => ({ ...item, physicalInput: "" }));
            setItems(itemsWithInput);
        } catch (err) {
            console.error("Checklist error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchChecklist(); }, []);

    // Logic for Filtering and Pagination
    const filteredItems = useMemo(() => {
        setCurrentPage(1); // Reset to page 1 on search
        return items.filter(item =>
            item.brand_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            item.batch_number.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [items, searchTerm]);

    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
    const paginatedData = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredItems.slice(start, start + itemsPerPage);
    }, [filteredItems, currentPage]);

    const handleDownloadPDF = async () => {
        try {
            setDownloading(true);
            const token = localStorage.getItem("access_token");
            const baseUrl = window.location.origin.includes('localhost')
                ? "http://localhost:8000"
                : window.location.origin;

            const downloadUrl = `${baseUrl}/api/alerts/checklist/pdf?token=${token}`;

            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', `Inventory_Audit_${new Date().toISOString().split('T')[0]}.pdf`);
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                link.remove();
                setDownloading(false);
            }, 1000);
        } catch (err) {
            console.error("PDF Download Error:", err);
            setDownloading(false);
        }
    };

    const handleInputChange = (id, value) => {
        setItems(items.map(item => item.id === id ? { ...item, physicalInput: value } : item));
    };

    const submitReconciliation = async (item) => {
        if (item.physicalInput === "" || isNaN(item.physicalInput)) return;
        setReconciling(item.id);
        try {
            await apiPost("/alerts/reconcile", {
                drug_id: item.id,
                physical_quantity: parseInt(item.physicalInput)
            });
            alert(`Verified: ${item.brand_name} updated.`);
            fetchChecklist();
        } catch (err) {
            alert("Update failed.");
        } finally {
            setReconciling(null);
        }
    };

    return (
        <div style={{ maxWidth: "1200px", margin: "2rem auto", padding: "1.5rem", fontFamily: "sans-serif" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "2rem", flexWrap: "wrap", gap: "20px" }}>
                <div>
                    <h2 style={{ margin: 0 }}>Full Dispensary Inventory Checklist</h2>
                    <p style={{ color: "#666", marginBottom: "15px" }}>Search and verify every batch currently in stock.</p>

                    <input
                        type="text"
                        placeholder="Search brand or batch number..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        style={{
                            width: "350px",
                            padding: "12px",
                            borderRadius: "8px",
                            border: "2px solid #3182ce",
                            fontSize: "15px",
                            outline: "none"
                        }}
                    />
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={fetchChecklist} style={actionBtnStyle}>Refresh</button>
                    <button
                        onClick={handleDownloadPDF}
                        disabled={downloading}
                        style={{ ...actionBtnStyle, background: "#38a169", opacity: downloading ? 0.7 : 1 }}
                    >
                        {downloading ? "⌛ Generating..." : "📥 Download PDF"}
                    </button>
                </div>
            </div>

            {loading ? <p>Loading inventory...</p> : (
                <>
                    <div style={{ background: "white", borderRadius: "8px", boxShadow: "0 2px 10px rgba(0,0,0,0.05)", overflow: "hidden", border: "1px solid #edf2f7" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                            <thead>
                                <tr style={{ background: "#f7fafc", textAlign: "left", borderBottom: "2px solid #edf2f7" }}>
                                    <th style={thStyle}>Drug Detail</th>
                                    <th style={thStyle}>Status</th>
                                    <th style={thStyle}>System Qty</th>
                                    <th style={thStyle}>Physical Count</th>
                                    <th style={thStyle}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedData.length === 0 ? (
                                    <tr><td colSpan="5" style={{ textAlign: "center", padding: "3rem", color: "#718096" }}>No matching drugs found.</td></tr>
                                ) : (
                                    paginatedData.map((item) => {
                                        const isLowStock = item.quantity <= item.reorder_level;
                                        return (
                                            <tr key={item.id} style={{ borderBottom: "1px solid #edf2f7" }}>
                                                <td style={tdStyle}>
                                                    <div style={{ fontWeight: "bold" }}>{item.brand_name}</div>
                                                    <div style={{ fontSize: "12px", color: "#718096" }}>Batch: {item.batch_number} | Exp: {item.expiry_date}</div>
                                                </td>
                                                <td style={tdStyle}>
                                                    <span style={{
                                                        fontSize: "11px", fontWeight: "bold", padding: "4px 8px", borderRadius: "4px",
                                                        background: isLowStock ? '#fff5f5' : '#f0fff4',
                                                        color: isLowStock ? '#c53030' : '#2f855a'
                                                    }}>
                                                        {isLowStock ? 'LOW STOCK' : 'STABLE'}
                                                    </span>
                                                </td>
                                                <td style={{ ...tdStyle, fontSize: "16px", fontWeight: "600" }}>{item.quantity}</td>
                                                <td style={tdStyle}>
                                                    <input
                                                        type="number"
                                                        placeholder="Count..."
                                                        value={item.physicalInput}
                                                        onChange={(e) => handleInputChange(item.id, e.target.value)}
                                                        style={{ width: "80px", padding: "8px", borderRadius: "4px", border: "1px solid #cbd5e0" }}
                                                    />
                                                </td>
                                                <td style={tdStyle}>
                                                    <button
                                                        onClick={() => submitReconciliation(item)}
                                                        disabled={reconciling === item.id || !item.physicalInput}
                                                        style={{
                                                            padding: "8px 12px",
                                                            background: !item.physicalInput ? "#ccc" : "#3182ce",
                                                            color: "white", border: "none", borderRadius: "4px", cursor: "pointer"
                                                        }}
                                                    >
                                                        {reconciling === item.id ? "..." : "Verify"}
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', marginTop: '20px', alignItems: 'center' }}>
                            <button
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage(p => p - 1)}
                                style={pageBtnStyle}
                            >
                                Previous
                            </button>
                            <span style={{ fontWeight: 'bold' }}>Page {currentPage} of {totalPages}</span>
                            <button
                                disabled={currentPage === totalPages}
                                onClick={() => setCurrentPage(p => p + 1)}
                                style={pageBtnStyle}
                            >
                                Next
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

const actionBtnStyle = { padding: "10px 15px", borderRadius: "6px", border: "none", cursor: "pointer", background: "#3182ce", color: "white", fontWeight: "bold" };
const thStyle = { padding: "15px" };
const tdStyle = { padding: "15px" };
const pageBtnStyle = { padding: "8px 16px", borderRadius: "4px", border: "1px solid #3182ce", background: "white", color: "#3182ce", cursor: "pointer", fontWeight: "bold" };

export default DispensaryChecklist;