/**
* worker/resourceSeed.ts — default values for editable resources, taken from src/content/club.json
 * and public/challenges/index.json. Used when no site_content row exists yet.
 */
import type { StaticResourceKey } from '../shared/resources.ts'

export const RESOURCE_SEED: Record<StaticResourceKey, unknown> = {
  club: {
    "promise": "Thử AI trong 5 phút. Không cần biết code.",
    "intro": "CLB AI giúp bạn khám phá, học kỹ năng mới và biến ý tưởng thành sản phẩm thật.",
    "pillars": [
      {
        "title": "Khám phá",
        "text": "Thử AI, hỏi, kiểm chứng"
      },
      {
        "title": "Học",
        "text": "Kỹ năng mới, từng bước"
      },
      {
        "title": "Làm ra",
        "text": "Sản phẩm thật, cùng nhóm"
      }
    ],
    "roles": [
      "Ý tưởng",
      "Viết nội dung",
      "Thiết kế",
      "Quay dựng",
      "Kiểm thử",
      "Thuyết trình"
    ],
    "teacherLine": "Dành cho thầy cô: dùng AI an toàn trong lớp học, đặt đề bài cho học sinh.",
    "safetyNote": "Dùng AI an toàn: không nhập thông tin cá nhân, không dùng khuôn mặt người thật, chỉ dùng công cụ miễn phí."
  },
  teachers: {
    "headline": "Dùng AI an toàn trong lớp học",
    "intro": "Thầy cô không cần chuyên môn tin học. Học cùng học sinh, bằng công cụ miễn phí.",
    "benefits": [
      "Cách dùng AI an toàn cho lớp học, có ví dụ",
      "Thấy học sinh đang dùng AI thế nào",
      "Đặt đề bài thật cho học sinh làm"
    ],
    "ways": [
      {
        "title": "Dự một buổi",
        "text": "Dự một buổi Workshop hoặc buổi thử."
      },
      {
        "title": "Đặt đề bài",
        "text": "Ví dụ: bộ câu hỏi ôn tập cho môn của thầy cô."
      },
      {
        "title": "Làm cố vấn",
        "text": "Góp ý ở các mốc, khoảng vài giờ mỗi tháng."
      }
    ],
    "classExamples": [
      "Tạo bộ câu hỏi ôn tập từ bài học bằng AI, thầy cô duyệt lại trước khi dùng.",
      "Cho học sinh so sánh bài viết do người và AI viết, rồi thảo luận cách nhận biết."
    ],
    "contact": ""
  },
  contact: {
    "intro": "Hỏi về CLB, đặt đề bài, hoặc làm cố vấn. Chúng tôi trả lời trong vài ngày làm việc.",
    "channels": []
  },
  challenges: { challenges: [] },
}
