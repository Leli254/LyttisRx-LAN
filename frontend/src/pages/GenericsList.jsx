import React, { useState, useEffect } from "react";
import { apiGet, apiDelete } from "../api/api";
import { Link } from "react-router-dom";

export default function GenericsList() {
    const [generics, setGenerics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [refreshKey, setRefreshKey] = useState(0);
    const itemsPerPage = 2;

    // Use lower case to match your App.jsx getRole function logic
    const userRole = localStorage.getItem("role")?.toLowerCase();
    const isAdmin = userRole === "admin";

    const fetchGenerics = async () => {
        try {
            setLoading(true);
            const data = await apiGet("/stock/generics");
            setGenerics(data || []);
        } catch (err) {
            console.error("Failed to fetch generics");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchGenerics(); }, [refreshKey]);

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure? This will set any linked brands to 'No Generic'. This action cannot be undone.")) return;
        try {
            await apiDelete(`/stock/generics/${id}`);
            setGenerics(generics.filter(g => g.id !== id));
        } catch (err) {
            alert("Delete failed. This supplier may be linked to active inventory records.");
        }
    };

    // Robust Search: Filters by Name or Description
    const filteredItems = generics.filter(g =>
        g.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (g.description && g.description.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    // Pagination Calculation
    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredItems.slice(indexOfFirstItem, indexOfLastItem);

    if (loading) return <div style={{ padding: '60px', textAlign: 'center', color: '#4a5568', fontWeight: 'bold' }}>Loading Molecule Registry...</div>;

    return (
        <div style={{ maxWidth: "1000px", margin: "2rem auto", padding: "0 20px", fontFamily: 'sans-serif' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2 style={{ margin: 0, color: '#2d3748' }}>Generic Molecules</h2>
                    <p style={{ margin: 0, color: '#718096', fontSize: '14px' }}>Active pharmaceutical ingredients catalog.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        onClick={() => setRefreshKey(prev => prev + 1)}
                        style={syncBtnStyle}
                    >
                        Sync Data
                    </button>
                    <Link to="/add-generic" style={addBtnStyle}>+ Add New</Link>
                </div>
            </div>

            <input
                type="text"
                placeholder="Search generics by name or description..."
                style={searchStyle}
                value={searchTerm}
                onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1); // Reset to page 1 on search
                }}
            />

            <div style={tableWrapperStyle}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ textAlign: 'left', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                            <th style={thStyle}>ID</th>
                            <th style={thStyle}>Generic Name</th>
                            <th style={thStyle}>Description</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {currentItems.length > 0 ? currentItems.map(g => (
                            <tr key={g.id} style={trStyle}>
                                <td style={{ padding: '15px', color: '#718096' }}>#{g.id}</td>
                                <td style={{ padding: '15px', fontWeight: 'bold', color: '#2d3748' }}>{g.name}</td>
                                <td style={{ padding: '15px', color: '#4a5568', fontSize: '14px' }}>
                                    {g.description || <em style={{ color: '#cbd5e0' }}>No notes</em>}
                                </td>
                                <td style={{ padding: '15px', textAlign: 'right' }}>
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '15px', alignItems: 'center' }}>
                                        <Link to={`/edit-generic/${g.id}`} style={editBtnLinkStyle}>Edit</Link>

                                        {isAdmin ? (
                                            <button onClick={() => handleDelete(g.id)} style={deleteBtnActionStyle}>Delete</button>
                                        ) : (
                                            <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Locked</span>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr>
                                <td colSpan="4" style={{ textAlign: 'center', padding: '40px', color: '#a0aec0' }}>
                                    No generic molecules found matching your search.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* --- Updated Pagination Controls --- */}
            {totalPages > 1 && (
                <div style={paginationContainer}>
                    <button
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(p => p - 1)}
                        style={{ ...navBtnStyle, opacity: currentPage === 1 ? 0.5 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                    >
                        &larr; Previous
                    </button>

                    <span style={pageIndicatorStyle}>
                        Page <strong>{currentPage}</strong> of {totalPages}
                    </span>

                    <button
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage(p => p + 1)}
                        style={{ ...navBtnStyle, opacity: currentPage >= totalPages ? 0.5 : 1, cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer' }}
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
const searchStyle = { width: '100%', padding: '14px', marginBottom: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', outline: 'none', fontSize: '15px', boxSizing: 'border-box' };
const tableWrapperStyle = { background: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' };
const addBtnStyle = { textDecoration: 'none', background: '#059669', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', fontSize: '14px' };
const syncBtnStyle = { background: '#3182ce', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', border: 'none', cursor: 'pointer', fontSize: '14px' };
const editBtnLinkStyle = { textDecoration: 'none', color: '#2563eb', fontSize: '14px', fontWeight: 'bold', padding: '5px 10px', borderRadius: '4px', border: '1px solid #bfdbfe', background: '#eff6ff' };
const deleteBtnActionStyle = { background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold', padding: 0 };

// Pagination Styles
const paginationContainer = { display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '30px', gap: '20px' };
const pageIndicatorStyle = { fontSize: '14px', color: '#4a5568' };
const navBtnStyle = {
    background: '#059669', // Emerald Green
    color: 'white',
    border: 'none',
    padding: '10px 25px',
    borderRadius: '6px',
    fontWeight: 'bold',
    fontSize: '14px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    transition: 'transform 0.1s, background 0.2s'
};