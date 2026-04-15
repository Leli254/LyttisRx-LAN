import React, { useState, useEffect } from "react";
import { apiGet, apiDelete } from "../api/api";
import { Link } from "react-router-dom";

export default function BrandsList() {
    const [brands, setBrands] = useState([]);
    const [generics, setGenerics] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [refreshKey, setRefreshKey] = useState(0);
    const itemsPerPage = 12;

    const userRole = localStorage.getItem("role")?.toLowerCase();
    const isAdmin = userRole === "admin";

    const fetchData = async () => {
        try {
            setLoading(true);
            const [productsData, genericsData] = await Promise.all([
                apiGet("/stock/products"),
                apiGet("/stock/generics")
            ]);
            setBrands(productsData || []);
            setGenerics(genericsData || []);
        } catch (err) {
            console.error("Failed to fetch registry data:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, [refreshKey]);

    const getGenericName = (genericId) => {
        if (!genericId) return null;
        const match = generics.find(g => g.id === genericId);
        return match ? match.name : null;
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure? This removes the brand definition. Batches will remain as 'Unbranded'.")) return;
        try {
            await apiDelete(`/stock/products/${id}`);
            setBrands(brands.filter(b => b.id !== id));
        } catch (err) {
            alert("Delete failed. This brand might be linked to existing stock batches.");
        }
    };

    const filteredItems = brands.filter(b => {
        const genName = getGenericName(b.generic_id) || "";
        return b.brand_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            genName.toLowerCase().includes(searchTerm.toLowerCase());
    });

    const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = filteredItems.slice(indexOfFirstItem, indexOfLastItem);

    if (loading) return <div style={{ padding: '60px', textAlign: 'center', color: '#4a5568', fontWeight: 'bold' }}>Syncing Registries...</div>;

    return (
        <div style={{ maxWidth: "1100px", margin: "2rem auto", padding: "0 20px", fontFamily: 'sans-serif' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2 style={{ margin: 0, color: '#2d3748' }}>Brand & Product Registry</h2>
                    <p style={{ margin: 0, color: '#718096', fontSize: '14px' }}>Managing medication brand mapping and reorder levels.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        onClick={() => setRefreshKey(prev => prev + 1)}
                        style={syncBtnStyle}
                    >
                        Sync Data
                    </button>
                    <Link to="/add-brand" style={addBtnStyle}>+ Register Brand</Link>
                </div>
            </div>

            <input
                type="text"
                placeholder="Search by Brand or Generic molecule..."
                style={searchStyle}
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            />

            <div style={tableWrapperStyle}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ textAlign: 'left', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                            <th style={thStyle}>Brand Name</th>
                            <th style={thStyle}>Generic Molecule</th>
                            <th style={thStyle}>Min. Level</th>
                            <th style={thStyle}>Classification</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {currentItems.length > 0 ? currentItems.map(b => {
                            const genName = getGenericName(b.generic_id);
                            const isOtc = !b.is_controlled && !b.is_pom;
                            return (
                                <tr key={b.id} style={trStyle}>
                                    <td style={{ padding: '14px', fontWeight: 'bold', color: '#2d3748' }}>{b.brand_name}</td>
                                    <td style={{ padding: '14px', color: '#4a5568' }}>
                                        {genName ? (
                                            <span style={{ background: '#ebf8ff', color: '#2b6cb0', padding: '4px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: '500' }}>
                                                {genName}
                                            </span>
                                        ) : (
                                            <span style={{ color: '#a0aec0', fontSize: '13px', fontStyle: 'italic' }}>
                                                ⚠️ Unlinked
                                            </span>
                                        )}
                                    </td>
                                    <td style={{ padding: '14px' }}>
                                        <span style={badgeStyle}>{b.reorder_level} units</span>
                                    </td>
                                    <td style={{ padding: '14px' }}>
                                        <div style={{ display: 'flex', gap: '5px' }}>
                                            {b.is_controlled && <span style={ddaBadgeStyle}>DDA</span>}
                                            {b.is_pom && <span style={pomBadgeStyle}>POM</span>}
                                            {isOtc && <span style={regBadgeStyle}>OTC</span>}
                                        </div>
                                    </td>
                                    <td style={{ padding: '14px', textAlign: 'right' }}>
                                        <div style={{ display: 'flex', gap: '15px', justifyContent: 'flex-end', alignItems: 'center' }}>
                                            <Link to={`/edit-brand/${b.id}`} style={editBtnStyle}>Edit</Link>
                                            {isAdmin ? (
                                                <button onClick={() => handleDelete(b.id)} style={deleteBtnStyle}>Delete</button>
                                            ) : (
                                                <span style={{ fontSize: '11px', color: '#cbd5e0' }}>Locked</span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        }) : (
                            <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#a0aec0' }}>
                                    No brands found matching your search.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <div style={{ marginTop: '25px', display: 'flex', gap: '12px', justifyContent: 'center', alignItems: 'center' }}>
                    <button
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(p => p - 1)}
                        style={{ ...pageBtnStyle, opacity: currentPage === 1 ? 0.5 : 1 }}
                    >
                        Previous
                    </button>
                    <span style={{ fontSize: '14px', fontWeight: 'bold', color: '#4a5568' }}>
                        Page {currentPage} of {totalPages}
                    </span>
                    <button
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage(p => p + 1)}
                        style={{ ...pageBtnStyle, opacity: currentPage >= totalPages ? 0.5 : 1 }}
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
}

const thStyle = { padding: '12px', fontSize: '12px', color: '#718096', textTransform: 'uppercase', letterSpacing: '0.05em' };
const trStyle = { borderBottom: '1px solid #edf2f7', transition: 'background 0.2s' };
const searchStyle = { width: '100%', padding: '14px', marginBottom: '20px', borderRadius: '10px', border: '1px solid #e2e8f0', outline: 'none', fontSize: '16px', boxSizing: 'border-box' };
const tableWrapperStyle = { background: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', overflow: 'hidden' };
const addBtnStyle = { textDecoration: 'none', background: '#059669', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', fontSize: '14px' };
const syncBtnStyle = { background: '#3182ce', color: 'white', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', border: 'none', cursor: 'pointer', fontSize: '14px' };
const editBtnStyle = { textDecoration: 'none', color: '#2563eb', fontSize: '14px', fontWeight: 'bold', padding: '5px 10px', borderRadius: '4px', border: '1px solid #bfdbfe', background: '#eff6ff' };
const deleteBtnStyle = { background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold', padding: 0 };
const pageBtnStyle = { padding: '8px 16px', borderRadius: '6px', border: '1px solid #e2e8f0', cursor: 'pointer', background: 'white', fontWeight: '600', color: '#4a5568' };
const badgeStyle = { background: '#f1f5f9', color: '#475569', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' };
const ddaBadgeStyle = { background: '#fee2e2', color: '#991b1b', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #fecaca' };
const pomBadgeStyle = { background: '#fef3c7', color: '#92400e', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #fde68a' };
const regBadgeStyle = { background: '#f0fdf4', color: '#166534', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #bbf7d0' };