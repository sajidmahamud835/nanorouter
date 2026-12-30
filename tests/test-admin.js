const http = require("http");
// Just check if the env exists from inside the running server
http.get("http://127.0.0.1:20128/api/health", res => {
  let body = "";
  res.on("data", c => body += c);
  res.on("end", () => {
    if (res.statusCode === 200) console.log("Server OK");
    else console.log("Server down:", res.statusCode, body);
  });
});

// Try to access the admin endpoint with different key formats
const tests = [
  ["c5vwtwqp63dif44nf3xl6r6j3caz6h", "exact"],
  ["c5vwtwqp63dif44nf3xl6r6j3caz6h", "exact POST"],
];
for (const [key, label] of tests) {
  const data = JSON.stringify({name:"test"});
  const req = http.request({
    hostname:"127.0.0.1",port:20128,
    path:"/api/admin/tenants",
    method:"POST",
    headers:{
      "X-Admin-Key":key,
      "Content-Type":"application/json",
      "Content-Length":Buffer.byteLength(data)
    }
  }, res => {
    let body = "";
    res.on("data", c => body += c);
    res.on("end", () => console.log(label, res.statusCode, body.substring(0,200)));
  });
  req.write(data);
  req.end();
}
