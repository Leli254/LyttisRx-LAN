import React, { useState } from "react";
import { apiPost } from "../api/api"; // Adjust based on your api utility path

function AccountSettings() {
    const [passwords, setPasswords] = useState({
        old_password: "",
        new_password: "",
        confirm_password: ""
    });
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({ type: "", text: "" });

    const handleChange = (e) => {
        setPasswords({ ...passwords, [e.target.name]: e.target.value });
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        setMessage({ type: "", text: "" });

        if (passwords.new_password !== passwords.confirm_password) {
            return setMessage({ type: "error", text: "New passwords do not match." });
        }

        setLoading(true);
        try {
            await apiPost("/auth/change-password", {
                old_password: passwords.old_password,
                new_password: passwords.new_password
            });
            setMessage({ type: "success", text: "Password changed successfully!" });
            setPasswords({ old_password: "", new_password: "", confirm_password: "" });
        } catch (err) {
            setMessage({ type: "error", text: err?.response?.data?.detail || "Failed to update password." });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ maxWidth: "600px", margin: "2rem auto", padding: "20px" }}>
            <h2 style={{ color: "#1e293b", marginBottom: "1.5rem" }}>Account Settings</h2>

            <div style={cardStyle}>
                <h3 style={{ fontSize: "16px", marginBottom: "1rem" }}>Security: Change Password</h3>

                {message.text && (
                    <div style={{
                        padding: "10px",
                        borderRadius: "6px",
                        marginBottom: "1rem",
                        backgroundColor: message.type === "error" ? "#fee2e2" : "#dcfce7",
                        color: message.type === "error" ? "#991b1b" : "#166534",
                        fontSize: "14px"
                    }}>
                        {message.text}
                    </div>
                )}

                <form onSubmit={handlePasswordChange}>
                    <div style={formGroup}>
                        <label style={labelStyle}>Current Password</label>
                        <input
                            type="password"
                            name="old_password"
                            value={passwords.old_password}
                            onChange={handleChange}
                            style={inputStyle}
                            required
                        />
                    </div>
                    <div style={formGroup}>
                        <label style={labelStyle}>New Password</label>
                        <input
                            type="password"
                            name="new_password"
                            value={passwords.new_password}
                            onChange={handleChange}
                            style={inputStyle}
                            required
                        />
                    </div>
                    <div style={formGroup}>
                        <label style={labelStyle}>Confirm New Password</label>
                        <input
                            type="password"
                            name="confirm_password"
                            value={passwords.confirm_password}
                            onChange={handleChange}
                            style={inputStyle}
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={loading}
                        style={loading ? { ...btnStyle, opacity: 0.7 } : btnStyle}
                    >
                        {loading ? "Updating..." : "Update Password"}
                    </button>
                </form>
            </div>
        </div>
    );
}

// --- Styles (Matching your Slate/Green theme) ---
const cardStyle = {
    background: "white",
    padding: "24px",
    borderRadius: "12px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)"
};

const formGroup = { marginBottom: "15px" };
const labelStyle = { display: "block", fontSize: "13px", fontWeight: "bold", color: "#475569", marginBottom: "5px" };
const inputStyle = { width: "100%", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0", boxSizing: "border-box" };
const btnStyle = {
    width: "100%",
    padding: "12px",
    background: "#059669",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontWeight: "bold",
    cursor: "pointer",
    marginTop: "10px"
};

export default AccountSettings;