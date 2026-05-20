const express = require("express");
const { Readable } = require("stream");
const app = express();

const PORT = 8888;

app.get("/", (_, res) => res.send("Just a bot"));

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

    // 2. Lấy Content-Type thực tế của file ảnh sau khi đã redirect (ví dụ: image/jpeg)
    const contentType = response.headers.get("content-type") || "image/jpeg";
    res.setHeader("Content-Type", contentType);

    // Cache-Control tùy chọn: Ngăn trình duyệt lưu ảnh cũ nếu bạn muốn mỗi lần gọi là 1 ảnh ngẫu nhiên mới
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

    // 3. Chuyển đổi luồng dữ liệu (Web Stream) sang Node Stream và pipe thẳng về client
    Readable.fromWeb(response.body).pipe(res);
  } catch (error) {
    console.error("Lỗi hệ thống:", error);
    res.status(500).send("Lỗi server khi xử lý ảnh");
  }
});

app.listen(PORT, () => {
  console.log(
    `Server đang chạy công khai tại: http://localhost:${PORT}/random-image`,
  );
});
