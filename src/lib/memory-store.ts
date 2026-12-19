import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { FOLDER } from "@/lib/cloudinary";

/**
 * The memories live in Cloudinary itself: every photo or video in dad-birthday/memories is a memory,
 * and its caption, who it's from, year, wall order and hidden flag are stored on the asset as
 * contextual metadata. No separate database. Server only: listing and editing use the API secret.
 */

export const storeConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
);

let configured = false;
export function cld() {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

export type StoredMemory = {
  publicId: string;
  type: "image" | "video";
  width: number;
  height: number;
  caption: string;
  from?: string;
  year?: number;
  order: number;
  hidden: boolean;
};

type Resource = {
  public_id: string;
  resource_type: string;
  width?: number;
  height?: number;
  created_at?: string;
  asset_folder?: string;
  context?: { custom?: Record<string, string> };
};

export const inMemoriesFolder = (r: Pick<Resource, "public_id" | "asset_folder">) =>
  r.asset_folder === FOLDER.memories || r.public_id.startsWith(`${FOLDER.memories}/`);

function toStored(r: Resource): StoredMemory {
  const c = r.context?.custom ?? {};
  const order = Number(c.order);
  const year = Number(c.year);
  return {
    publicId: r.public_id,
    type: r.resource_type === "video" ? "video" : "image",
    width: r.width || 4,
    height: r.height || 5,
    caption: c.caption ?? "",
    from: c.from || undefined,
    year: Number.isFinite(year) && year > 1900 ? year : undefined,
    // something dropped straight into the folder in Cloudinary's console goes to the end of the tunnel
    order: Number.isFinite(order) ? order : Date.parse(r.created_at ?? "") / 1000 || 1e10,
    hidden: c.hidden === "1",
  };
}

async function drain(fetchPage: (cursor?: string) => Promise<{ resources: Resource[]; next_cursor?: string }>) {
  const out: Resource[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchPage(cursor);
    out.push(...page.resources);
    cursor = page.next_cursor;
  } while (cursor);
  return out;
}

/**
 * Every memory, hidden ones included, in wall order. Newer Cloudinary accounts file assets by asset
 * folder; older ones by public-id prefix. Both are read and merged, so either kind of account works.
 */
export async function listStored(): Promise<StoredMemory[]> {
  const c = cld();
  const byFolder = await drain((next_cursor) =>
    c.api.resources_by_asset_folder(FOLDER.memories, { context: true, max_results: 500, next_cursor }),
  ).catch(() => [] as Resource[]);
  const byPrefix = (
    await Promise.all(
      (["image", "video"] as const).map((resource_type) =>
        drain((next_cursor) =>
          c.api.resources({ type: "upload", prefix: `${FOLDER.memories}/`, resource_type, context: true, max_results: 500, next_cursor }),
        ).catch(() => [] as Resource[]),
      ),
    )
  ).flat();
  const seen = new Map<string, Resource>();
  for (const r of [...byFolder, ...byPrefix]) {
    if (r.resource_type === "image" || r.resource_type === "video") seen.set(`${r.resource_type}:${r.public_id}`, r);
  }
  return [...seen.values()].map(toStored).sort((a, b) => a.order - b.order);
}

/** One asset, checked to be a memory (in the memories folder). */
export async function getStored(publicId: string, type: "image" | "video"): Promise<StoredMemory | null> {
  const r = (await cld().api.resource(publicId, { resource_type: type, context: true }).catch(() => null)) as Resource | null;
  return r && inMemoriesFolder(r) ? toStored(r) : null;
}

/** Writes a memory's details onto its asset (all keys every time, so an emptied field clears). */
export async function writeStored(m: Pick<StoredMemory, "publicId" | "type" | "caption" | "from" | "year" | "order" | "hidden">) {
  const context = {
    caption: m.caption,
    from: m.from ?? "",
    year: m.year ? String(m.year) : "",
    order: String(m.order),
    hidden: m.hidden ? "1" : "0",
  };
  // "key=value|key=value", with = and | escaped as Cloudinary expects
  const encoded = Object.entries(context)
    .map(([k, v]) => `${k}=${v.replace(/([=|])/g, "\\$1")}`)
    .join("|");
  await cld().uploader.add_context(encoded, [m.publicId], { resource_type: m.type });
}

export async function destroyStored(m: Pick<StoredMemory, "publicId" | "type">) {
  await cld().uploader.destroy(m.publicId, { resource_type: m.type, invalidate: true });
}
