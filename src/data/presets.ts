/** Lộ trình nội dung nạp 1 chạm */
export interface SeedPreset {
  title: string
  angle: string
  hook: string
  pillar: string
  formats: string[]
}

export const FOUNDATION_POSTS: SeedPreset[] = [
  { title: 'Giới thiệu: tôi dựng gì và cho ai', angle: 'Ngách, phần mềm, cách làm việc', hook: "I edit long videos so creators can stop editing them.", pillar: 'Chuyện nghề', formats: ['linkedin', 'short'] },
  { title: 'Before/After: nhịp dựng talking-head', angle: 'Cùng một đoạn, cắt 2 cách', hook: 'Same clip. Same words. One of them loses you at second 4.', pillar: 'Before/After', formats: ['short', 'x'] },
  { title: 'Safe zone phụ đề trên Reels và Shorts', angle: 'Chỗ UI che mất chữ', hook: 'Your captions are hiding behind the like button.', pillar: 'Kiến thức dựng', formats: ['short', 'linkedin', 'fbgroup'] },
  { title: 'Lỗi âm thanh podcast hay gặp', angle: 'Room tone, J/L cut', hook: 'People forgive soft video. They leave when the audio jumps.', pillar: 'Kiến thức dựng', formats: ['short', 'fbgroup'] },
  { title: 'Mini case study: video long-form 400K views', angle: 'Bối cảnh, quyết định dựng, kết quả', hook: 'This video passed 400K views in under 2 months. Here is what we cut.', pillar: 'Case study', formats: ['linkedin', 'x', 'long'] },
  { title: 'Quy trình nhận footage đến bàn giao', angle: 'Để khách thấy làm việc với bạn nhẹ đầu', hook: 'Send the footage on Monday. Here is what happens next.', pillar: 'Hậu trường', formats: ['linkedin', 'short'] },
  { title: 'Mẹo Lua tự động hóa trong DaVinci Resolve', angle: 'Một script tiết kiệm thời gian thật', hook: 'I got tired of doing this by hand, so I wrote 20 lines of Lua.', pillar: 'Tự động hóa', formats: ['short', 'x'] },
  { title: '3 lỗi hook khiến người xem lướt qua', angle: 'Ví dụ cụ thể và cách sửa', hook: 'If your video starts with "Hey guys, welcome back", read this.', pillar: 'Kiến thức dựng', formats: ['short', 'linkedin', 'x'] },
  { title: 'Cách tôi làm việc: vòng sửa, deadline, file', angle: 'Đặt kỳ vọng, lọc khách phù hợp', hook: 'Two revision rounds, a clear deadline, and no mystery folders.', pillar: 'Chuyện nghề', formats: ['linkedin', 'fbgroup'] },
]

export const AUTHORITY_VIDEOS: SeedPreset[] = [
  { title: 'Authority 1: Mổ xẻ 60 giây đầu của một video thật', angle: 'Loom/YouTube 6-10 phút, giải thích từng quyết định', hook: 'I re-cut the first minute of this video. Here is every choice and why.', pillar: 'Before/After', formats: ['long', 'short'] },
  { title: 'Authority 2: Từ 1 tập podcast ra 8 clip', angle: 'Chọn đoạn, dựng, đặt tiêu đề', hook: 'One 50 minute episode. Eight clips. This is how I pick them.', pillar: 'Kiến thức dựng', formats: ['long', 'short'] },
  { title: 'Authority 3: Workflow DaVinci + Fusion + script', angle: 'Cho thấy chiều sâu kỹ thuật', hook: 'My timeline builds itself before I make the first creative cut.', pillar: 'Tự động hóa', formats: ['long', 'linkedin'] },
]
