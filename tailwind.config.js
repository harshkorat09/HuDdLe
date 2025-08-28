/** @type {import('tailwindcss').Config} */
export default {
content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
theme: {
extend: {
boxShadow: {
soft: "0 4px 16px -3px rgba(0,0,0,0.08)",
},
colors: {
brand: {
900: "#0c0c0d",
800: "#1b1b1d",
},
},
},
},
plugins: [],
}