const crypto = require("crypto");
// Test: does calling crypto() as a function work?
try { console.log("crypto() returns:", typeof crypto()); } catch(e) { console.log("crypto() throws:", e.message); }
console.log("crypto.timingSafeEqual exists:", typeof crypto.timingSafeEqual);
