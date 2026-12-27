const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";

function createUploadError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Uploads an image buffer to ImgBB and returns the hosted image details.
// The API key stays on the server and is never returned to the client.
export async function uploadImageToImgBB(imageBuffer, filename = "image") {
  const apiKey = process.env.IMGBB_API_KEY;

  if (!apiKey) {
    throw createUploadError("IMGBB_API_KEY is not configured", 500);
  }

  const formData = new FormData();
  formData.append("image", imageBuffer.toString("base64"));
  formData.append("name", filename);

  let response;
  try {
    response = await fetch(
      `${IMGBB_UPLOAD_URL}?key=${encodeURIComponent(apiKey)}`,
      { method: "POST", body: formData }
    );
  } catch (error) {
    const reason = error?.cause?.code || error?.message || "unknown error";
    throw createUploadError(`Could not reach ImgBB (${reason})`, 502);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw createUploadError("ImgBB returned an unexpected response", 502);
  }

  if (!response.ok || !payload?.success || !payload?.data?.url) {
    throw createUploadError(
      payload?.error?.message || "ImgBB rejected the image upload",
      502
    );
  }

  return {
    url: payload.data.url,
    displayUrl: payload.data.display_url || payload.data.url,
    width: Number(payload.data.width) || null,
    height: Number(payload.data.height) || null,
  };
}
