import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiGet, apiPut } from "../api/api";

export default function EditSupplier() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        phone: "",
        contact_person: ""
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const loadSupplier = async () => {
            try {
                setLoading(true);
                const data = await apiGet(`/stock/suppliers/${id}`);
                setFormData({
                    name: data.name || "",
                    email: data.email || "",
                    phone: data.phone || "",
                    contact_person: data.contact_person || ""
                });
            } catch (err) {
                setError("Supplier details could not be loaded.");
            } finally {
                setLoading(false);
            }
        };
        loadSupplier();
    }, [id]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        try {
            await apiPut(`/stock/suppliers/${id}`, formData);
            navigate("/manage/suppliers");
        } catch (err) {
            setError(err.response?.data?.detail || "Update failed. Please check your data.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div style={{ textAlign: 'center', padding: '60px', color: '#4a5568' }}>Loading Supplier...</div>;

    return (
        <div style={{ maxWidth: '500px', margin: '2rem auto', padding: '20px', fontFamily: 'sans-serif' }}>
            <h2 style={{ color: '#2c5282', borderBottom: '3px solid #3182ce', paddingBottom: '10px', marginBottom: '25px' }}>
                Edit Supplier: {formData.name}
            </h2>

            {error && <div style={errorBanner}>{error}</div>}

            <form onSubmit={handleSubmit} style={formBoxStyle}>
                <div style={{ marginBottom: '15px' }}>
                    <label style={labelStyle}>Company / Supplier Name</label>
                    <input
                        style={inputStyle}
                        value={formData.name}
                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                        required
                    />
                </div>

                <div style={{ marginBottom: '15px' }}>
                    <label style={labelStyle}>Contact Person</label>
                    <input
                        style={inputStyle}
                        value={formData.contact_person}
                        onChange={e => setFormData({ ...formData, contact_person: e.target.value })}
                        placeholder="Name of representative"
                    />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                    <div>
                        <label style={labelStyle}>Phone Number</label>
                        <input
                            style={inputStyle}
                            value={formData.phone}
                            onChange={e => setFormData({ ...formData, phone: e.target.value })}
                        />
                    </div>
                    <div>
                        <label style={labelStyle}>Email Address</label>
                        <input
                            style={inputStyle}
                            type="email"
                            value={formData.email}
                            onChange={e => setFormData({ ...formData, email: e.target.value })}
                        />
                    </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '25px' }}>
                    <button type="submit" disabled={saving} style={saveBtn}>
                        {saving ? "Updating..." : "Save Changes"}
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate("/manage/suppliers")}
                        style={cancelBtn}
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
}

// Styling
const formBoxStyle = { background: '#f7fafc', padding: '30px', borderRadius: '12px', border: '1px solid #e2e8f0' };
const labelStyle = { display: 'block', fontWeight: 'bold', color: '#4a5568', fontSize: '14px', marginBottom: '5px' };
const inputStyle = { width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e0', boxSizing: 'border-box', outline: 'none' };
const errorBanner = { padding: '15px', background: '#fff5f5', color: '#c53030', borderRadius: '8px', marginBottom: '20px', border: '1px solid #feb2b2', fontWeight: 'bold' };
const saveBtn = { flex: 2, padding: '14px', background: '#3182ce', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' };
const cancelBtn = { flex: 1, padding: '14px', background: '#edf2f7', color: '#4a5568', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 'bold' };