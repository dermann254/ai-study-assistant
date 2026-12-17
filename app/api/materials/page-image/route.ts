import { apiError } from "@/lib/http";
import { renderMaterialPageImage } from "@/lib/materials";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");
    const page = Number(url.searchParams.get("page") ?? "1");
    const result = await renderMaterialPageImage(id, page);
    if (!result) return apiError(404, "page_not_found", "That page could not be rendered.");
    return new Response(new Uint8Array(result.buffer), {
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return apiError(500, "page_image_failed", "Could not render this page.", true);
  }
}
