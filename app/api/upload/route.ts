import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSession } from "@/lib/auth";

const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

const MAX_UPLOAD_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

/**
 * Generates client-upload tokens for Vercel Blob, bypassing Vercel's 4.5MB
 * serverless request body limit while enforcing admin session auth.
 *
 * Note: onUploadCompleted is intentionally omitted so Vercel Blob does not
 * require a public webhook callback (works identically on localhost & prod).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const session = await getSession();
        if (!session) {
          throw new Error("Unauthorized access.");
        }

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_UPLOAD_SIZE_BYTES,
          addRandomSuffix: true,
        };
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error("Vercel Blob handleUpload error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to initialize upload.";
    const status = message === "Unauthorized access." ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
