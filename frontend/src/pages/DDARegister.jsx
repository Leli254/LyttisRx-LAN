import React, { useState, useEffect, useMemo } from "react";
import { apiGet } from "../api/api";
import VConsole from 'vconsole';

const DDARegister = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    // --- PAGINATION STATE ---
    const [currentPage, setCurrentPage] = useState(1);
    const recordsPerPage = 2; // Increased from 2 for better default view

    useEffect(() => {
        const vConsole = new VConsole();
        console.log("vConsole Initialized inside DDARegister");
        fetchData();
        return () => vConsole.destroy();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const logs = await apiGet("/stock/dda-ledger");
            setData(logs || []);
        } catch (err) {
            console.error("Failed to fetch DDA logs:", err);
        } finally {
            setLoading(false);
        }
    };

    const processedData = useMemo(() => {
        if (!data) return [];
        return [...data].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }, [data]);

    const filteredData = useMemo(() => {
        // Reset to page 1 whenever filters change
        setCurrentPage(1);
        return processedData.filter(entry => {
            if (!startDate || !endDate) return true;
            const entryDate = entry.timestamp.split("T")[0];
            return entryDate >= startDate && entryDate <= endDate;
        });
    }, [processedData, startDate, endDate]);

    // --- PAGINATION LOGIC ---
    const totalPages = Math.ceil(filteredData.length / recordsPerPage);

    const paginatedData = useMemo(() => {
        const firstIndex = (currentPage - 1) * recordsPerPage;
        const lastIndex = firstIndex + recordsPerPage;
        return filteredData.slice(firstIndex, lastIndex);
    }, [filteredData, currentPage]);

    const handleDownload = async () => {
        try {
            setDownloading(true);
            const token = localStorage.getItem("access_token");
            const params = new URLSearchParams();
            if (startDate) params.append("start_date", startDate);
            if (endDate) params.append("end_date", endDate);

            const baseUrl = window.location.origin;
            const downloadUrl = `${baseUrl}/api/stock/dda-ledger/download?${params.toString()}&token=${token}`;

            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', `DDA_Register_${new Date().toISOString().split('T')[0]}.pdf`);
            document.body.appendChild(link);
            link.click();

            setTimeout(() => {
                link.remove();
                setDownloading(false);
            }, 1000);

        } catch (err) {
            console.error("Download Error:", err);
            setDownloading(false);
        }
    };

    if (loading) return (
        <div style={{ padding: '100px', textAlign: 'center', fontFamily: 'monospace' }}>
            <p>Opening Legal Register...</p>
        </div>
    );

    return (
        <div style={{ padding: "30px", maxWidth: "1400px", margin: "auto", fontFamily: "'Courier New', Courier, monospace" }}>
            <div style={{ borderBottom: "3px solid #000", marginBottom: "20px", display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: "10px" }}>
                <div>
                    <h1 style={{ margin: 0, textTransform: 'uppercase', fontSize: "24px" }}>Dangerous Drugs Register (DDA)</h1>
                    <p style={{ margin: "5px 0 0", color: "#555" }}>Official record of controlled substance movements</p>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', fontFamily: 'sans-serif' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <label style={{ fontSize: '10px', fontWeight: 'bold' }}>FROM</label>
                        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={inputStyle} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <label style={{ fontSize: '10px', fontWeight: 'bold' }}>TO</label>
                        <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={inputStyle} />
                    </div>
                    <button onClick={handleDownload} disabled={downloading} style={{ ...btnStyle, opacity: downloading ? 0.5 : 1 }}>
                        {downloading ? "⌛ GENERATING..." : "💾 DOWNLOAD PDF"}
                    </button>
                    <button onClick={fetchData} style={{ ...btnStyle, backgroundColor: '#eee', color: '#000' }}>🔄 REFRESH</button>
                </div>
            </div>

            <div style={{ overflowX: 'auto', boxShadow: "5px 5px 0px #ccc", border: "2px solid #000" }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: "#fff" }}>
                    <thead>
                        <tr style={{ backgroundColor: '#000', color: '#fff' }}>
                            <th style={thStyle}>Date/Time</th>
                            <th style={thStyle}>Medication (Batch)</th>
                            <th style={thStyle}>Type</th>
                            <th style={thStyle}>Person / Entity</th>
                            <th style={thStyle}>Ref Number</th>
                            <th style={thStyle}>Qty</th>
                            <th style={{ ...thStyle, backgroundColor: "#333" }}>Legal Balance</th>
                            <th style={thStyle}>Pharmacist</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedData.length === 0 ? (
                            <tr><td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>No records found.</td></tr>
                        ) : (
                            paginatedData.map((entry, idx) => (
                                <tr key={idx} style={{ borderBottom: '1px solid #000' }}>
                                    <td style={tdStyle}>{entry.timestamp ? new Date(entry.timestamp).toLocaleString() : "N/A"}</td>
                                    <td style={tdStyle}><strong>{entry.brand_name}</strong><br /><small>Batch: {entry.batch_number}</small></td>
                                    <td style={{ ...tdStyle, fontWeight: 'bold', color: entry.entry_type === 'RECEIVE' ? '#2f855a' : '#c53030' }}>{entry.entry_type}</td>
                                    <td style={tdStyle}><strong>{entry.entity_name}</strong></td>
                                    <td style={tdStyle}><code>{entry.ref_number || "---"}</code></td>
                                    <td style={{ ...tdStyle, textAlign: 'center' }}>{entry.entry_type === 'RECEIVE' ? `+${entry.quantity}` : `-${entry.quantity}`}</td>
                                    <td style={{ ...tdStyle, textAlign: 'center', backgroundColor: '#f1f1f1' }}>{entry.running_balance ?? "0"}</td>
                                    <td style={tdStyle}>{entry.user_name}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* --- PAGINATION CONTROLS --- */}
            {totalPages > 1 && (
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: '20px',
                    padding: '15px',
                    backgroundColor: '#fff',
                    border: '2px solid #000',
                    boxShadow: "4px 4px 0px #eee"
                }}>
                    <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#000' }}>
                        PAGE {currentPage} OF {totalPages} | TOTAL {filteredData.length} RECORDS
                    </span>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            style={{
                                ...pageBtnStyle,
                                opacity: currentPage === 1 ? 0.4 : 1,
                                cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
                            }}
                        >
                            &larr; PREVIOUS
                        </button>
                        <button
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            style={{
                                ...pageBtnStyle,
                                opacity: currentPage === totalPages ? 0.4 : 1,
                                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
                            }}
                        >
                            NEXT &rarr;
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

const thStyle = { padding: '12px', textAlign: 'left', fontSize: '11px', textTransform: 'uppercase', borderRight: '1px solid #333' };
const tdStyle = { padding: '10px 12px', fontSize: '13px', borderRight: '1px solid #000' };
const inputStyle = { padding: '6px', border: '1px solid #000', fontSize: '12px' };
const btnStyle = { padding: '8px 16px', backgroundColor: '#000', color: '#fff', border: '1px solid #000', cursor: 'pointer', fontWeight: 'bold' };

const pageBtnStyle = {
    padding: '8px 20px',
    backgroundColor: '#2f855a', // Strong Green
    color: '#fff',              // White Text
    border: '2px solid #000',   // Black Border for consistency
    fontSize: '12px',
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: '1px'
};

export default DDARegister;