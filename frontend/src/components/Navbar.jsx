import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiPost } from "../api/api";

function Navbar() {
    const navigate = useNavigate();
    const [showMore, setShowMore] = useState(false);
    const dropdownRef = useRef(null);

    // ✅ ALIGNED: Using "role" to match Login.jsx
    const token = localStorage.getItem("access_token");
    const role = localStorage.getItem("role");
    const username = localStorage.getItem("username") || "User";

    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowMore(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    async function handleLogout() {
        try {
            await apiPost("/auth/logout");
        } catch (err) {
            console.warn("Backend logout failed or token already invalid.");
        } finally {
            // ✅ ALIGNED: Clear the exact keys set in Login.jsx
            localStorage.removeItem("access_token");
            localStorage.removeItem("role");
            localStorage.removeItem("username");

            navigate("/login");
        }
    }

    return (
        <nav style={navBarStyle}>
            <div style={logoStyle}>LyttisRx | Pharmacy Management</div>

            <div style={navLinksContainer}>
                {token ? (
                    <>
                        <div style={groupStyle}>
                            <Link to="/dashboard" style={linkStyle}>Dashboard</Link>
                            <Link to="/stock/list" style={linkStyle}>Inventory</Link>
                            <Link to="/sell-stock" style={linkStyle}>Dispense</Link>

                            <div style={{ position: "relative" }} ref={dropdownRef}>
                                <button
                                    onClick={() => setShowMore(!showMore)}
                                    style={moreButtonStyle}
                                >
                                    More {showMore ? "▲" : "▼"}
                                </button>

                                {showMore && (
                                    <div style={dropdownStyle}>
                                        {/* ✅ ADDED: High priority Alerts link */}
                                        <Link to="/alerts" style={{ ...dropdownLinkStyle, fontWeight: 'bold', color: '#e53e3e' }} onClick={() => setShowMore(false)}>
                                            ⚠️ System Alerts
                                        </Link>
                                        <div style={dividerStyle} />

                                        <Link to="/manage/suppliers" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Suppliers</Link>
                                        <Link to="/prescription-book" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Prescriptions</Link>
                                        <Link to="/sales-reports" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Sales Reports</Link>
                                        <Link to="/purchases" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Purchases</Link>

                                        <Link to="/audit" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Audit</Link>

                                        {/* Admin-only options */}
                                        {role === "admin" && (
                                            <>
                                                <div style={dividerStyle} />
                                                <Link to="/checklist" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Inventory Checklist</Link>
                                                <Link to="/dda-ledger" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>DDA Register</Link>
                                                <Link to="/manage-users" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Manage Users</Link>
                                                <Link to="/admin-settings" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Admin Settings</Link>
                                            </>
                                        )}

                                        <div style={dividerStyle} />
                                        <Link to="/account-settings" style={dropdownLinkStyle} onClick={() => setShowMore(false)}>Account Settings</Link>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div style={profileStyle}>
                            <div style={userInfoStyle}>
                                <span style={userLabelStyle}>{username}</span>
                                <span style={roleBadgeStyle}>{role || "staff"}</span>
                            </div>
                            <button onClick={handleLogout} style={logoutButtonStyle}>
                                Logout
                            </button>
                        </div>
                    </>
                ) : (
                    <div style={groupStyle}>
                        <Link to="/login" style={linkStyle}>Login</Link>
                        <Link to="/signup" style={linkStyle}>Signup</Link>
                    </div>
                )}
            </div>
        </nav>
    );
}

// --- Styles ---
const navBarStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.75rem 2rem", backgroundColor: "#2b6cb0", color: "#fff", boxShadow: "0 2px 4px rgba(0,0,0,0.1)", position: "sticky", top: 0, zIndex: 1000 };
const logoStyle = { fontWeight: "800", fontSize: "1.2rem", letterSpacing: "-0.5px", whiteSpace: "nowrap" };
const navLinksContainer = { display: "flex", alignItems: "center", justifyContent: "flex-end", flex: 1 };
const groupStyle = { display: "flex", alignItems: "center", gap: "0.5rem" };
const linkStyle = { color: "#fff", textDecoration: "none", fontSize: "0.9rem", fontWeight: "500", whiteSpace: "nowrap", padding: "0.5rem 0.8rem", borderRadius: "4px" };
const moreButtonStyle = { ...linkStyle, background: "rgba(255,255,255,0.1)", border: "none", cursor: "pointer" };
const dropdownStyle = { position: "absolute", top: "100%", right: 0, backgroundColor: "#fff", minWidth: "200px", boxShadow: "0 4px 12px rgba(0,0,0,0.15)", borderRadius: "6px", marginTop: "0.5rem", display: "flex", flexDirection: "column", padding: "0.5rem 0" };
const dropdownLinkStyle = { color: "#2d3748", padding: "0.75rem 1.2rem", textDecoration: "none", fontSize: "0.85rem", transition: 'background 0.2s' };
const dividerStyle = { height: "1px", backgroundColor: "#e2e8f0", margin: "0.4rem 0" };
const profileStyle = { display: "flex", alignItems: "center", gap: "1rem", paddingLeft: "1rem", borderLeft: "1px solid rgba(255,255,255,0.3)", marginLeft: "1rem" };
const userInfoStyle = { display: "flex", flexDirection: "column", alignItems: "flex-end" };
const userLabelStyle = { fontSize: "0.85rem", fontWeight: "600" };
const roleBadgeStyle = { fontSize: "0.65rem", textTransform: "uppercase", backgroundColor: "rgba(255,255,255,0.2)", padding: "1px 5px", borderRadius: "3px" };
const logoutButtonStyle = { background: "#e53e3e", border: "none", color: "#fff", padding: "0.4rem 0.7rem", cursor: "pointer", borderRadius: "4px", fontSize: "0.8rem", fontWeight: "bold" };

export default Navbar;