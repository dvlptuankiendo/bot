const express = require("express");
const { Readable } = require("stream");
const app = express();

const PORT = 8888;
const UNSPLASH_RANDOM_URL = "https://api.unsplash.com/photos/random";
const PHOTO_QUERIES = [
  // "landscape",
  "art",
  "nature",
  "aerial",
  "minimal",
  "abstract",
  // "mountains",
  // "forest",
  // "ocean",
  // "lake",
  // "desert",
  // "sky",
  // "clouds",

];
const UNSPLASH_ACCESS_KEY = "n6wqVB_1ZyF88-2MqUqzMMBElMAQ8vN7SoRR1wrjI9w";

app.get("/", (_, res) => res.send("Just a bot"));

function pipeImage(response, res) {
  const contentType = response.headers.get("content-type") || "image/jpeg";
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  Readable.fromWeb(response.body).pipe(res);
}

app.get("/random-image", async (req, res) => {
  const { width = 1170, height = 2532, grayscale = false } = req.query;

  let targetUrl = `https://picsum.photos/${width}/${height}?random`;
  if (grayscale)
    targetUrl = `https://picsum.photos/${width}/${height}?random&grayscale`;

  try {
    // 1. Fetch URL. Node.js sẽ tự động "navigate" qua các bước redirect (302)
    // để đến được URL file ảnh cuối cùng.
    const response = await fetch(targetUrl);

    if (!response.ok) {
      return res.status(response.status).send("Không thể tải ảnh từ hệ thống");
    }

    pipeImage(response, res);
  } catch (error) {
    console.error("Lỗi hệ thống:", error);
    res.status(500).send("Lỗi server khi xử lý ảnh (1)");
  }
});

function parseDimension(value, fallback) {
  const n = Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n < 1) return fallback;
  return n;
}

function unsplashHeaders() {
  return {
    Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
    "Accept-Version": "v1",
  };
}

function photoOrientation(width, height) {
  if (width === height) return "squarish";
  return height > width ? "portrait" : "landscape";
}

function sizedUnsplashUrl(rawUrl, width, height, grayscale) {
  const url = new URL(rawUrl);
  url.searchParams.set("w", String(width));
  url.searchParams.set("h", String(height));
  url.searchParams.set("fit", "crop");
  url.searchParams.set("crop", "entropy");
  url.searchParams.set("fm", "jpg");
  url.searchParams.set("q", "80");
  if (grayscale) url.searchParams.set("sat", "-100");
  return url.toString();
}

async function randomNaturePhoto(width, height, grayscale) {
  const query = PHOTO_QUERIES[Math.floor(Math.random() * PHOTO_QUERIES.length)];
  const params = new URLSearchParams({
    query,
    orientation: photoOrientation(width, height),
    content_filter: "high",
  });
  const response = await fetch(`${UNSPLASH_RANDOM_URL}?${params}`, {
    headers: unsplashHeaders(),
  });

  if (response.status === 401) {
    throw new Error("UNSPLASH_ACCESS_KEY không hợp lệ");
  }
  if (response.status === 403) {
    const detail = (await response.text()).trim();
    if (/rate limit/i.test(detail)) {
      throw new Error("Unsplash đã hết 50 request/giờ. Thử lại sau.");
    }
    throw new Error(detail ? `Unsplash 403: ${detail}` : "Unsplash 403");
  }
  if (!response.ok) {
    throw new Error(`Unsplash ${response.status}`);
  }

  const photo = await response.json();
  if (!photo?.urls?.raw) throw new Error("Unsplash photo missing");

  return {
    url: sizedUnsplashUrl(photo.urls.raw, width, height, Boolean(grayscale)),
    credit: photo.user?.name || "",
    profile: photo.user?.links?.html || "",
  };
}

app.get("/random-art", async (req, res) => {
  const width = parseDimension(req.query.width, 1170);
  const height = parseDimension(req.query.height, 2532);
  const { grayscale = false } = req.query;

  try {
    const photo = await randomNaturePhoto(width, height, grayscale);
    const response = await fetch(photo.url);

    if (!response.ok || !response.body) {
      return res.status(response.status).send("Không thể tải ảnh từ hệ thống");
    }

    if (photo.credit) res.setHeader("X-Photo-Credit", photo.credit);
    if (photo.profile) res.setHeader("X-Photo-Profile", photo.profile);
    pipeImage(response, res);
  } catch (error) {
    console.error("Lỗi hệ thống:", error);
    if (!res.headersSent) {
      const message = error.message?.startsWith("Unsplash")
        ? error.message
        : error.message === "UNSPLASH_ACCESS_KEY không hợp lệ"
          ? error.message
          : "Lỗi server khi xử lý ảnh";
      res.status(500).send(message);
    }
  }
});

app.listen(PORT, () => {
  console.log(
    `Server đang chạy tại: http://localhost:${PORT}/random-image và http://localhost:${PORT}/random-art`,
  );
});
