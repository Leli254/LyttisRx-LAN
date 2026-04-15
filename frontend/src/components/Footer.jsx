// src/components/Footer.jsx
import React from "react";

export default function Footer() {
    const year = new Date().getFullYear();

    // Defensive navigation handler to prevent default event bubbling issues
    const handleExternalLink = (e) => {
        // We let the default behavior happen but ensure it doesn't propagate
        // to any parent React Router listeners
        e.stopPropagation();
    };

    return (
        <footer style={footerStyle}>
            <div style={containerStyle}>
                <div style={sectionStyle}>
                    <span style={statusDot}></span>
                    <span>System Status: <strong>Active | Running</strong></span>
                </div>

                <div style={sectionStyle}>
                    &copy; {year} LyttisRx Pharmacy Management System
                </div>

                <div style={sectionStyle}>
                    Powered by Lyttis.com
                
                </div>
            </div>
        </footer>
    );
}

const footerStyle = {
    width: '100%',
    background: '#1a202c',
    color: '#edf2f7',
    padding: '12px 0',
    fontSize: '12px', // Slightly smaller for a cleaner look
    borderTop: '2px solid #3182ce',
    marginTop: 'auto',
    flexShrink: 0 // Prevents the footer from squishing in flex layouts
};

const containerStyle = {
    maxWidth: '1300px',
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 2rem',
    flexWrap: 'wrap',
    gap: '10px'
};

const sectionStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
};

const statusDot = {
    height: '8px',
    width: '8px',
    backgroundColor: '#48bb78',
    borderRadius: '50%',
    display: 'inline-block',
    boxShadow: '0 0 5px #48bb78' // Gives the dot a subtle "active" glow
};

const linkStyle = {
    color: '#63b3ed',
    textDecoration: 'none',
    fontWeight: '600'
};