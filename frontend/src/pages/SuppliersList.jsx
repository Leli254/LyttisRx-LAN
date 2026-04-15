import React, { useState, useEffect } from "react";
import { apiGet, apiDelete } from "../api/api";
import { Link, useNavigate } from "react-router-dom";

export default function SuppliersList() {
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);
    const navigate = useNavigate();

    // --- Pagination State ---
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 50; // Show 50 suppliers per page

    // Determine user role for conditional rendering of delete action
    const userRole = localStorage.getItem("role")?.toLowerCase();
    const isAdmin = userRole === "admin";

    const fetchSuppliers = async () => {
        try {
            setLoading(true);
            const data = await apiGet("/stock/suppliers");
            setSuppliers(data || []);
        } catch (err) {
            console.error("Failed to fetch suppliers:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSuppliers(); }, [refreshKey]);

    const handleDelete = async (id) => {
        if (!window.confirm("Delete this supplier? Historic batch records will be kept but marked 'No Supplier'.")) return;
        try {
            await apiDelete(`/stock/suppliers/${id}`);
            setSuppliers(suppliers.filter(s => s.id !== id));
        } catch (err) {
            alert("Delete failed. This supplier may be linked to active inventory records.");
        }
    };

    // Filter Logic
    const filtered = suppliers.filter(s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.contact_person && s.contact_person.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    // --- Pagination Logic ---
    const totalPages = Math.ceil(filtered.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filtered.slice(indexOfFirstItem, indexOfLastItem);

    const handleSearchChange = (e) => {
        setSearchTerm(e.target.value);
        setCurrentPage(1); // Reset to first page on new search
    };

    if (loading) return <div style={{ padding: '60px', textAlign: 'center', color: '#4a5568', fontWeight: 'bold' }}>Syncing Suppliers...</div>;

    return (
        <div style={{ maxWidth: "1000px", margin: "2rem auto", padding: "0 20px", fontFamily: 'sans-serif' }}>
            {/* Header Section */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2 style={{ margin: 0, color: '#2d3748' }}>Suppliers Registry</h2>
                    <p style={{ margin: 0, color: '#718096', fontSize: '14px' }}>Manage wholesale partners and contact details.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={() => setRefreshKey(prev => prev + 1)} style={syncBtnStyle}>
                        Sync Data
                    </button>
                    <button onClick={() => navigate("/add-supplier")} style={addBtnStyle}>
                        + Add Supplier
                    </button>
                </div>
            </div>

            {/* Search Input */}
            <input
                type="text"
                placeholder="Search by company or contact person..."
                style={searchStyle}
                value={searchTerm}
                onChange={handleSearchChange}
            />

            {/* Table Section */}
            <div style={tableWrapperStyle}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ textAlign: 'left', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                            <th style={thStyle}>Supplier / Company</th>
                            <th style={thStyle}>Contact Person</th>
                            <th style={thStyle}>Phone & Email</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {currentItems.length > 0 ? currentItems.map(s => (
                            <tr key={s.id} style={trStyle}>
                                <td style={{ padding: '15px', fontWeight: 'bold', color: '#2d3748' }}>{s.name}</td>
                                <td style={{ padding: '15px', color: '#4a5568' }}>
                                    {s.contact_person || <span style={{ color: '#cbd5e0', fontStyle: 'italic' }}>Not specified</span>}
                                </td>
                                <td style={{ padding: '15px', fontSize: '13px', color: '#4a5568', lineHeight: '1.4' }}>
                                    <div style={{ fontWeight: '600' }}>{s.phone || "---"}</div>
                                    <div style={{ color: '#718096' }}>{s.email || "---"}</div>
                                </td>
                                <td style={{ padding: '15px', textAlign: 'right' }}>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '15px', alignItems: 'center' }}>
                                        <Link to={`/edit-supplier/${s.id}`} style={editBtnLinkStyle}>
                                            Edit
                                        </Link>
                                        {isAdmin ? (
                                            <button onClick={() => handleDelete(s.id)} style={deleteBtnActionStyle}>
                                                Delete
                                            </button>
                                        ) : (
                                            <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Locked</span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan="4" style={{ padding: '40px', textAlign: 'center', color: '#a0aec0' }}>
                                    No suppliers found matching your search.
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
                        style={{ ...navBtnStyle, opacity: currentPage === 1 ? 0.5 : 1 }}
                    >
                        &larr; Previous
                    </button>

                    <span style={pageIndicatorStyle}>
                        Page <strong>{currentPage}</strong> of {totalPages}
                    </span>

                    <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        style={{ ...navBtnStyle, opacity: currentPage === totalPages ? 0.5 : 1 }}
                    >
                        Next &rarr;
                    </button>
                </div>
            )}
        </div>
    );
}

// Styles
const thStyle = { padding: '12px 15px', fontSize: '12px', color: '#718096', textTransform: 'uppercase', letterSpacing: '0.05em' };
const trStyle = { borderBottom: '1px solid #edf2f7', transition: 'background 0.2s' };
const searchStyle = { width: '100%', padding: '14px', marginBottom: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', outline: 'none', fontSize: '16px', boxSizing: 'border-box' };
const tableWrapperStyle = { background: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', overflow: 'hidden' };
const addBtnStyle = { background: '#059669', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' };
const syncBtnStyle = { background: '#3182ce', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', border: 'none', cursor: 'pointer', fontSize: '14px' };
const editBtnLinkStyle = { textDecoration: 'none', color: '#2563eb', fontSize: '14px', fontWeight: 'bold', padding: '5px 10px', borderRadius: '4px', border: '1px solid #bfdbfe', background: '#eff6ff' };
const deleteBtnActionStyle = { background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold', padding: 0 };

// Pagination Styles
const paginationContainer = { display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '30px', gap: '20px' };
const pageIndicatorStyle = { fontSize: '14px', color: '#4a5568' };
const navBtnStyle = {
    background: '#059669', // Strong Green
    color: 'white',
    border: 'none',
    padding: '10px 25px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '14px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    transition: 'transform 0.1s, background 0.2s'
};