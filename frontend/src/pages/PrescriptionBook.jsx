import React, { useState, useEffect, useMemo } from "react";
import { apiGet } from "../api/api";
import VConsole from 'vconsole';

const PrescriptionBook = () => {
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const recordsPerPage = 10;

    useEffect(() => {
        const vConsole = new VConsole();
        fetchBook();
        return () => vConsole.destroy();
    }, []);

    const fetchBook = async () => {
        try {
            setLoading(true);
            const data = await apiGet("/stock/prescription-book");
            setEntries(data || []);
        } catch (err) {
            console.error("Failed to load prescription book", err);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = () => {
        setDownloading(true);
        const token = localStorage.getItem("access_token");
        const params = new URLSearchParams();
        if (startDate) params.append("start_date", startDate);
        if (endDate) params.append("end_date", endDate);

        const baseUrl = window.location.origin;
        const downloadUrl = `${baseUrl}/api/stock/prescription-book/download?${params.toString()}&token=${token}`;

        const link = document.createElement('a');
        link.href = downloadUrl;
        link.setAttribute('download', `Prescription_Book_${new Date().toISOString().split('T')[0]}.pdf`);
        document.body.appendChild(link);
        link.click();

        setTimeout(() => {
            link.remove();
            setDownloading(false);
        }, 1500);
    };

    // Filter Logic - Updated to handle data correctly
    const filteredEntries = useMemo(() => {
        if (!entries) return [];

        return entries.filter(e => {
            // Search logic (Handles nulls)
            const name = (e.patient_name || "").toLowerCase();
            const rcpt = (e.receipt_number || "").toLowerCase();
            const search = searchTerm.toLowerCase();
            const matchesSearch = name.includes(search) || rcpt.includes(search);

            // Date Range logic
            if (!startDate && !endDate) return matchesSearch;

            // Extract date part safely
            const entryDate = e.date ? e.date.toString().split("T")[0] : "";

            let matchesDate = true;
            if (startDate) matchesDate = matchesDate && entryDate >= startDate;
            if (endDate) matchesDate = matchesDate && entryDate <= endDate;

            return matchesSearch && matchesDate;
        });
    }, [entries, searchTerm, startDate, endDate]);

    // Handle page reset on search/filter
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, startDate, endDate]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredEntries.length / recordsPerPage) || 1;
    const paginatedData = useMemo(() => {
        const start = (currentPage - 1) * recordsPerPage;
        return filteredEntries.slice(start, start + recordsPerPage);
    }, [filteredEntries, currentPage]);

    if (loading) return <div style={{ padding: '100px', textAlign: 'center', fontFamily: 'monospace' }}>Opening Register...</div>;

    return (
        <div style={{ padding: "30px", maxWidth: "1400px", margin: "auto", fontFamily: "'Times New Roman', serif" }}>
            <div style={{ borderBottom: "2px solid #000", marginBottom: "20px", display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: '10px' }}>
                <div>
                    <h1 style={{ margin: 0, textTransform: 'uppercase', letterSpacing: '1px' }}>Prescription Register</h1>
                    <p style={{ fontStyle: 'italic', color: '#555', margin: 0 }}>Official record of clinical prescriptions dispensed</p>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end', fontFamily: 'sans-serif' }}>
                    <div style={filterGroup}>
                        <label style={labelStyle}>Search</label>
                        <input
                            type="text"
                            placeholder="Patient/Receipt..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={inputStyle}
                        />
                    </div>
                    <div style={filterGroup}>
                        <label style={labelStyle}>From</label>
                        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={inputStyle} />
                    </div>
                    <div style={filterGroup}>
                        <label style={labelStyle}>To</label>
                        <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={inputStyle} />
                    </div>
                    <button onClick={handleDownload} disabled={downloading} style={{ ...btnStyle, opacity: downloading ? 0.5 : 1 }}>
                        {downloading ? "⌛ PROCESSING..." : "💾 DOWNLOAD PDF"}
                    </button>
                    <button onClick={fetchBook} style={{ ...btnStyle, backgroundColor: '#eee', color: '#000' }}>🔄 REFRESH</button>
                </div>
            </div>

            <div style={{ overflowX: 'auto', border: '1px solid #000' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff' }}>
                    <thead>
                        <tr style={{ backgroundColor: '#f4f4f4', borderBottom: '2px solid #000' }}>
                            <th style={thStyle}>Date</th>
                            <th style={thStyle}>Receipt</th>
                            <th style={thStyle}>Patient Particulars</th>
                            <th style={thStyle}>Prescriber / Institution</th>
                            <th style={thStyle}>Medicines Dispensed</th>
                            <th style={thStyle}>Dosage Instructions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paginatedData.length === 0 ? (
                            <tr><td colSpan="6" style={{ textAlign: 'center', padding: '30px' }}>No prescription records found.</td></tr>
                        ) : (
                            paginatedData.map((entry) => (
                                <tr key={entry.id} style={{ borderBottom: '1px solid #ddd' }}>
                                    <td style={tdStyle}>{new Date(entry.date).toLocaleDateString('en-GB')}</td>
                                    <td style={tdStyle}><code style={{ background: '#eee', padding: '2px 4px' }}>{entry.receipt_number}</code></td>
                                    <td style={tdStyle}>
                                        <strong>{entry.patient_name || "Walk-in Client"}</strong><br />
                                        <small>{entry.age || "N/A"} | {entry.sex || "N/A"}</small>
                                    </td>
                                    <td style={tdStyle}>
                                        {entry.prescriber || "N/A"}<br />
                                        <small style={{ color: '#666' }}>{entry.institution || "N/A"}</small>
                                    </td>
                                    <td style={{ ...tdStyle, maxWidth: '250px' }}>{entry.drugs}</td>
                                    <td style={{ ...tdStyle, fontStyle: 'italic', color: '#2c5282' }}>{entry.instructions || "As prescribed"}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '20px',
                padding: '15px',
                backgroundColor: '#fff',
                border: '2px solid #000',
                boxShadow: "4px 4px 0px #ddd"
            }}>
                <span style={{ fontSize: '13px', fontWeight: 'bold', fontFamily: 'sans-serif' }}>
                    PAGE {currentPage} OF {totalPages} | {filteredEntries.length} TOTAL RECORDS
                </span>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        style={{ ...pageBtnStyle, backgroundColor: currentPage === 1 ? '#ccc' : '#2f855a' }}
                    >
                        &larr; PREVIOUS
                    </button>
                    <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages || totalPages === 1}
                        style={{ ...pageBtnStyle, backgroundColor: (currentPage === totalPages || totalPages === 1) ? '#ccc' : '#2f855a' }}
                    >
                        NEXT &rarr;
                    </button>
                </div>
            </div>

            <div style={{ marginTop: '30px', fontSize: '11px', borderTop: '1px solid #ccc', paddingTop: '10px', fontStyle: 'italic' }}>
                * This document is a legal requirement under the Pharmacy and Poisons Act.
                Confidentiality of patient data must be maintained at all times.
            </div>
        </div>
    );
};

// Styles
const thStyle = { padding: '12px', border: '1px solid #ccc', textAlign: 'left', fontWeight: 'bold', fontSize: '13px' };
const tdStyle = { padding: '10px 12px', border: '1px solid #ccc', verticalAlign: 'top', fontSize: '13px' };
const inputStyle = { padding: '6px', border: '1px solid #000', fontSize: '12px' };
const labelStyle = { fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '2px' };
const filterGroup = { display: 'flex', flexDirection: 'column' };
const btnStyle = { padding: '8px 15px', backgroundColor: '#000', color: '#fff', border: '1px solid #000', cursor: 'pointer', fontWeight: 'bold', fontSize: '12px' };

const pageBtnStyle = {
    padding: '8px 20px',
    color: '#fff',
    border: '2px solid #000',
    fontSize: '11px',
    fontWeight: 'bold',
    cursor: 'pointer',
    textTransform: 'uppercase'
};

export default PrescriptionBook;