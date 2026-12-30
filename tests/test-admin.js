const http = require("http");
// Test existing non-admin route
http.get("http://127.0.0.1:20128/api/health", res => {
  let body = "";
  res.on("data", c => body += c);
  res.on("end", () => console.log("/api/health:", res.statusCode, body.substring(0,200)));
});
// Test non-existent route
http.get("http://127.0.0.1:20128/api/doesnotexist", res => {
  let body = "";
  res.on("data", c => body += c);
  res.on("end", () => console.log("/api/doesnotexist:", res.statusCode, body.substring(0,200)));
});
// Test admin debug
http.get("http://127.0.0.1:20128/api/admin/debug", res => {
  let body = "";
  res.on("data", c => body += c);
  res.on("end", () => console.log("/api/admin/debug:", res.statusCode, body.substring(0,200)));
});
// Test admin tenants
http.get("http://127.0.0.1:20128/api/admin/tenants", {
  headers: {"X-Admin-Key":"c5vwtwqp63dif44nf3xl6r6j3caz6h"}
}, res => {
  let body = "";
  res.on("data", c => body += c);
  res.on("end", () => console.log("/api/admin/tenants:", res.statusCode, body.substring(0,200)));
});
