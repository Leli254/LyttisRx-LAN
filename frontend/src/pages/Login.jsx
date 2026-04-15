import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiPost } from "../api/api";

function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    // Recovery states
    const [isRecovering, setIsRecovering] = useState(false);
    const [recoveryPin, setRecoveryPin] = useState("");

    async function handleLogin(e) {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const formData = new URLSearchParams({
                grant_type: "password",
                username,
                password,
            });

            const data = await apiPost("/auth/login", formData.toString(), {
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
            });

            // ─── CRITICAL: Use consistent keys that Dashboard + api.js expect ───
            localStorage.setItem("access_token", data.access_token); // ← was "token"
            localStorage.setItem("role", data.role);          // ← was "user_role"
            localStorage.setItem("username", data.username || username);

            navigate("/dashboard");
        } catch (err) {
            setError(err.message || "Connection to pharmacy server failed.");
        } finally {
            setLoading(false);
        }
    }

    async function handleOfflineRecovery() {
        setError("");

        if (!username || !recoveryPin) {
            setError("Please enter both your username and recovery PIN.");
            return;
        }

        try {
            // Attempt server-side PIN verification and password reset
            const newPass = prompt(
                "Enter your new password (min 8 characters):"
            );
            if (!newPass || newPass.length < 8) {
                setError("Password must be at least 8 characters.");
                return;
            }

            await apiPost("/auth/reset-password-sync", {
                username,
                new_password: newPass,
                recovery_pin: recoveryPin,
            });

            alert("Password updated successfully. Please log in.");
            setIsRecovering(false);
            setRecoveryPin("");
            setPassword("");
        } catch (err) {
            setError(err.message || "Recovery failed. Check your PIN and try again.");
        }
    }

    return (
        <div style={containerStyle}>
            <h2 style={titleStyle}>
                {isRecovering ? "Secure Reset" : "Pharmacy Login"}
            </h2>

            {error && <div style={errorBannerStyle}>{error}</div>}

            {!isRecovering ? (
                <form onSubmit={handleLogin} style={formStyle}>
                    <div style={fieldWrapper}>
                        <label style={labelStyle}>Username</label>
                        <input
                            placeholder="Enter username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            style={inputStyle}
                        />
                    </div>
                    <div style={fieldWrapper}>
                        <label style={labelStyle}>Password</label>
                        <input
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            style={inputStyle}
                        />
                    </div>
                    <button type="submit" style={btnStyle} disabled={loading}>
                        {loading ? "Signing in..." : "Sign In"}
                    </button>
                    <p onClick={() => setIsRecovering(true)} style={forgotPassStyle}>
                        Forgot your password?
                    </p>
                </form>
            ) : (
                <div style={formStyle}>
                    <p style={recoveryHintStyle}>
                        Enter your <strong>Username</strong> and <strong>4-digit PIN</strong> to reset your password.
                    </p>
                    <input
                        placeholder="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        style={inputStyle}
                    />
                    <input
                        type="password"
                        placeholder="0 0 0 0"
                        value={recoveryPin}
                        maxLength={4}
                        onChange={(e) =>
                            setRecoveryPin(e.target.value.replace(/\D/g, ""))
                        }
                        style={pinInputStyle}
                    />
                    <button
                        onClick={handleOfflineRecovery}
                        style={{ ...btnStyle, background: "#2f855a" }}
                    >
                        Verify & Reset Password
                    </button>
                    <button
                        onClick={() => {
                            setIsRecovering(false);
                            setError("");
                            setRecoveryPin("");
                        }}
                        style={backBtnStyle}
                    >
                        Return to Login
                    </button>
                </div>
            )}
        </div>
    );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const containerStyle = { maxWidth: 400, margin: "80px auto", padding: "30px", background: "white", border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)", fontFamily: "Inter, sans-serif" };
const titleStyle = { textAlign: "center", color: "#2d3748", marginBottom: "25px", fontWeight: "800" };
const errorBannerStyle = { color: "#c53030", textAlign: "center", background: "#fff5f5", padding: "12px", borderRadius: "6px", fontSize: "14px", marginBottom: "20px", border: "1px solid #feb7b7" };
const formStyle = { display: "flex", flexDirection: "column", gap: "15px" };
const fieldWrapper = { display: "flex", flexDirection: "column", gap: "5px" };
const labelStyle = { fontSize: "12px", fontWeight: "bold", color: "#4a5568", textTransform: "uppercase" };
const inputStyle = { padding: "12px", borderRadius: "6px", border: "1px solid #cbd5e0", fontSize: "15px", outline: "none" };
const pinInputStyle = { ...inputStyle, textAlign: "center", letterSpacing: "0.8rem", fontSize: "24px", fontWeight: "bold" };
const btnStyle = { padding: "14px", background: "#3182ce", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "15px", fontWeight: "700", marginTop: "10px" };
const forgotPassStyle = { color: "#3182ce", cursor: "pointer", textAlign: "center", fontSize: "13px", marginTop: "10px" };
const recoveryHintStyle = { fontSize: "13px", color: "#718096", textAlign: "center", lineHeight: "1.5" };
const backBtnStyle = { background: "none", border: "none", color: "#a0aec0", cursor: "pointer", fontSize: "13px" };

export default Login;