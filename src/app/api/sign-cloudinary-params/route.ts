import { v2 as cloudinary } from "cloudinary";
import { FOLDER } from "@/lib/cloudinary";
import { isFamily } from "@/lib/family";

/**
 * Signs uploads from the add-memory sheet (pattern from Ian's portfolio).
 * Only a device that has entered the family passcode gets a signature, and only into
 * the memories folder. The API secret never leaves the server.
 */
export async function POST(request: Request) {
  if (!process.env.CLOUDINARY_API_SECRET) {
    return Response.json({ error: "Uploads aren't set up yet" }, { status: 503 });
  }
  if (!(await isFamily())) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { paramsToSign?: Record<string, string> } | null;
  const params = body?.paramsToSign;
  if (!params || typeof params !== "object") return Response.json({ error: "Bad request" }, { status: 400 });
  if (params.folder !== FOLDER.memories) {
    return Response.json({ error: "Uploads go to the memories folder only" }, { status: 400 });
  }

  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);
  return Response.json({ signature });
}
