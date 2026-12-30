export async function GET() {
  return Response.json({
    nanoAdminKeyExists: !!process.env.NANO_ADMIN_KEY,
    nanoAdminKeyLen: (process.env.NANO_ADMIN_KEY || "").length,
    nodeEnv: process.env.NODE_ENV,
  });
}
