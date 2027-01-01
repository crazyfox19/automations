import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { presignUpload } from "@/lib/r2";
import { getAccount, signInFirst } from "@/lib/session";
import { CV_TYPES, cvTypeFromName, uploadUrlSchema } from "@/lib/validation";

// Step 1 of 2. The browser uploads the CV straight to R2, because Vercel limits a
// function's request body to 4.5 MB and CVs may be up to 5 MB.
export async function POST(request: Request) {
  if (!(await getAccount())) return signInFirst();

  const body = await request.json().catch(() => null);
  const parsed = uploadUrlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Upload a PDF or DOCX file of 5 MB or less." },
      { status: 400 },
    );
  }

  const { fileName, contentType, size } = parsed.data;
  if (cvTypeFromName(fileName) !== contentType) {
    return NextResponse.json({ error: "The file name and type do not match." }, { status: 400 });
  }

  const key = `cvs/${randomUUID()}.${CV_TYPES[contentType]}`;
  try {
    const uploadUrl = await presignUpload(key, contentType, size);
    return NextResponse.json({ key, uploadUrl });
  } catch (error) {
    console.error("presign upload failed", error);
    return NextResponse.json({ error: "Uploads are not available right now." }, { status: 500 });
  }
}
