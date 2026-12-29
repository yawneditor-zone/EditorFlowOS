import type { LabelType, ScriptCategory, ScriptTemplate } from '../types'

export const VARIABLES = [
  { key: 'name', label: 'Tên khách', fallback: 'Alex' },
  { key: 'channel', label: 'Kênh / Công ty', fallback: 'your channel' },
  { key: 'platform', label: 'Nền tảng', fallback: 'YouTube' },
  { key: 'video_detail', label: 'Chi tiết video vừa xem', fallback: 'the episode about hiring your first employee' },
  { key: 'praise', label: 'Điểm khen thực tế', fallback: 'you got to the real numbers in the first minute' },
  { key: 'problem', label: '1 vấn đề hậu kỳ cụ thể', fallback: 'the captions sit under the like and share buttons on mobile' },
  { key: 'niche', label: 'Ngách', fallback: 'podcast' },
  { key: 'portfolio', label: 'Link portfolio / sample', fallback: '[your portfolio link]' },
] as const

export type VarKey = (typeof VARIABLES)[number]['key']
export type VarValues = Record<VarKey, string>

export function fillTemplate(body: string, values: Partial<VarValues>): string {
  return body.replace(/\{(\w+)\}/g, (m, key: string) => {
    const v = VARIABLES.find((x) => x.key === key)
    if (!v) return m
    const out = values[v.key]?.trim() || v.fallback
    return /(^|[.?!]\s+|\n)$/.test(body.slice(0, body.indexOf(m))) ? out.charAt(0).toUpperCase() + out.slice(1) : out
  })
}

type Row = [id: string, category: ScriptCategory, channel: string, labelType: LabelType, title: string, vietnameseNote: string, body: string, nicheTag?: string]

const ROWS: Row[] = [
  ['fb-connect', 'comment', 'Facebook', 'connect', 'FB: Comment kết nối', 'Dùng dưới bài chia sẻ hoặc khoe video trong group. Không nhắc dịch vụ.',
    `Just watched {video_detail}. The part where {praise} is what kept me there. How long did that one take you to put together?`],
  ['fb-overflow', 'comment', 'Facebook', 'overflow', 'FB: Comment mở cơ hội overflow', 'Chỉ dùng sau khi đã có vài lần tương tác. Không chèn link.',
    `You're putting out a lot lately. If the editing side ever piles up, I take overflow work for {niche} creators, so you keep your style and just get your evenings back. Happy to compare notes anytime.`],
  ['li-connect', 'comment', 'LinkedIn', 'connect', 'LinkedIn: Comment kết nối', 'Thêm một ý thật, hỏi một câu ngắn.',
    `Good point, {name}. I saw the same thing in {video_detail}: {praise}. Did you plan that upfront or find it in the edit?`],
  ['li-overflow', 'comment', 'LinkedIn', 'overflow', 'LinkedIn: Comment mở cơ hội overflow', 'Dùng khi họ nói về việc thiếu thời gian, muốn đăng nhiều hơn.',
    `The posting schedule is usually where this gets hard. I'm an editor and I pick up overflow cuts for teams that already have their format figured out. If a busy week hits, I'm glad to help.`],
  ['x-connect', 'comment', 'X', 'connect', 'X: Reply kết nối', 'Ngắn, một quan sát.',
    `{praise}. That was the moment for me in {video_detail}.`],
  ['x-overflow', 'comment', 'X', 'overflow', 'X: Reply mở cơ hội overflow', 'Khi họ than về edit hoặc tìm editor.',
    `I edit {niche} videos and have room for a bit of overflow this month. Glad to take one off your plate if the queue is backed up.`],
  ['yt-connect', 'comment', 'YouTube', 'connect', 'YouTube: Comment kết nối', 'Ghi timestamp nếu có.',
    `{praise}. I was going to watch five minutes of {video_detail} and finished the whole thing.`],
  ['yt-overflow', 'comment', 'YouTube', 'overflow', 'YouTube: Comment mở cơ hội overflow', 'Chỉ dùng khi đã comment kết nối trước đó.',
    `Been following the last few uploads and the pace of output is impressive. I'm an editor in the {niche} space. If you ever want a second pair of hands for Shorts or cleanup, I'd enjoy working on this.`],

  ['story-reply', 'warm', 'Instagram', 'single', 'Story Reply', 'Phản hồi story, chưa bán gì.',
    `This looks like a fun one to shoot. Is it going on {channel} this week?`],
  ['warm-dm', 'warm', 'Instagram', 'single', 'Warm DM sau vài lần tương tác', 'Khi họ đã trả lời comment hoặc story.',
    `Hey {name}, enjoyed going back and forth with you. I watched {video_detail} and noticed {problem}. It's a small fix. Want me to show you what I mean with a short screen recording?`],
  ['warm-wa', 'warm', 'WhatsApp', 'single', 'Warm message WhatsApp/Discord', 'Người đã biết bạn.',
    `Hi {name}, quick one. I have space for one more {niche} client next month. Do you know anyone who's stuck doing their own edits? Happy to help you too if that's useful.`],

  ['cold-dm-obs', 'cold', 'Instagram', 'single', 'Cold DM: mở bằng quan sát', 'Không báo giá, không tặng test miễn phí.',
    `Hi {name}, I watched {video_detail}. {praise}.

One thing I noticed: {problem}. Is that something you've been meaning to fix, or not on the list right now?`],
  ['cold-dm-pain', 'cold', 'X', 'single', 'Cold DM: mở bằng nỗi đau', 'Cho người đăng đều nhưng tự dựng.',
    `Hey {name}, you post a lot and it looks like you're doing the editing yourself. Is turning your long videos into clips eating more time than you'd like?`],
  ['cold-email', 'cold', 'Email', 'single', 'Cold Email: quan sát + đề xuất nhỏ', 'Dòng đầu tiên là tiêu đề email.',
    `Subject: {video_detail}

Hi {name},

I watched {video_detail}. {praise}.

I did notice {problem}. It's likely costing you some watch time, and it's quick to fix in the edit.

I'm a video editor and have cut for 50+ creators. If it helps, I can send a two minute screen recording showing exactly what I'd change. Want it?

Thuy D.
@yawn.editor`],
  ['cold-email-proof', 'cold', 'Email', 'single', 'Cold Email: có bằng chứng', 'Dùng cho kênh đã kiếm tiền rõ.',
    `Subject: editing for {channel}

Hi {name},

Short version: I edit {niche} videos. Recent work includes short-form clips past 1M views and a long-form YouTube video that passed 400K views within 2 months.

On {channel}, I'd start with one thing: {problem}.

Samples are here: {portfolio}

Is editing help something you're looking at this quarter?

Thuy D.`],

  ['up-general', 'upwork', 'Upwork', 'single', 'Upwork: 3 đoạn đi thẳng vào bài đăng', 'Sửa câu đầu theo đúng yêu cầu trong job post.',
    `Hi {name}, you need a {niche} editor who can fix {problem}. I've handled that for other creators and I work in DaVinci Resolve Studio, Premiere Pro and After Effects.

Closest sample to your project: {portfolio}. I've edited for 50+ creators, with short-form clips past 1M views and one long-form YouTube video past 400K views within 2 months.

Two questions before I quote: how much raw footage is there per video, and is there a published video whose style you want to match?`],
  ['up-short', 'upwork', 'Upwork', 'single', 'Upwork: gói Shorts hàng tuần', 'Job cần cắt nhiều clip.',
    `Hi {name}, pulling strong clips out of long footage is most of what I do. The hard part is picking moments that make sense on their own, then keeping captions inside the safe zone.

Here's an example: {portfolio}

How many clips per week are you after, and do you pick the moments or should I?`],

  ['fu-observation', 'followup', 'Email', 'single', 'Follow-up 1: thêm một quan sát', 'Đưa giá trị mới, không hỏi "đã đọc chưa".',
    `Hi {name}, one more thing from {video_detail}: {problem}. Tightening that in the first 30 seconds would be my first move. Want me to mock it up?`],
  ['fu-resource', 'followup', 'Email', 'single', 'Follow-up 2: tặng mẹo dùng được ngay', 'Mẹo họ tự làm được.',
    `Hi {name}, a quick tip you can use with or without me: keep captions above the bottom 20% and away from the right edge, so app buttons don't cover them. Hope it helps the next upload.`],
  ['fu-proof', 'followup', 'Email', 'single', 'Follow-up 3: gửi ví dụ liên quan', 'Gửi sample cùng ngách.',
    `Hi {name}, I put a {niche} example here that's close to your format: {portfolio}. Look at the first 10 seconds. That's the pacing I had in mind for {channel}.`],
  ['fu-close', 'followup', 'Email', 'single', 'Follow-up cuối: đóng vòng lịch sự', 'Sau tin này thì dừng.',
    `Hi {name}, I'll stop here so I'm not filling your inbox. If editing gets heavy later, reply to this thread and I'll pick it up. Good luck with {channel}.`],

  ['ob-price', 'objection', 'Email', 'single', 'Chê giá cao', 'Giữ giá, giảm phạm vi.',
    `That makes sense. I'd rather not cut the price and quietly cut the effort. We could reduce the scope instead: fewer videos, one revision round, or simpler graphics. Which would you miss least?`],
  ['ob-has-editor', 'objection', 'Email', 'single', 'Đang có editor', 'Đề nghị làm dự phòng.',
    `Good to hear you're covered. I'm not trying to replace someone who's working well. If they're ever booked or you want extra clips from the same footage, I can take the overflow.`],
  ['ob-budget', 'objection', 'Email', 'single', 'Chưa có ngân sách', 'Hẹn lại có ngày cụ thể.',
    `Totally fair. Would it be useful if I check back in about two months? Meanwhile, fixing {problem} is something you can do yourself and it's worth doing first.`],
  ['ob-free-test', 'objection', 'Email', 'single', 'Đòi edit test miễn phí', 'Đề nghị test trả phí nhỏ.',
    `I don't do unpaid test edits, but I'm happy to start small. We can do one paid trial clip at a fixed price. If it's not a fit, you keep the file and we're done. Meanwhile here's finished work: {portfolio}`],

  ['dc-open', 'discovery', 'Call', 'single', 'Discovery: mở đầu và đặt khung', 'Bình tĩnh, hỏi trước, giá sau.',
    `Thanks for the time, {name}. I'd like to ask a few questions about how you make videos now, then I'll tell you honestly whether I can help. If it's a fit we'll talk numbers at the end. Sound okay?`],
  ['dc-diagnose', 'discovery', 'Call', 'single', 'Discovery: câu hỏi chẩn đoán pain point', 'Để họ nói nhiều hơn bạn. Ghi lại nguyên văn.',
    `1. Walk me through what happens from the moment you stop recording until a video is live.
2. Which step takes the longest, or gets delayed the most?
3. What made you start looking for help now?
4. Have you worked with an editor before? What went well and what didn't?
5. What is a video supposed to do for your business: views, leads, sales, trust?
6. Which of your videos would you like the next ten to feel like?
7. If nothing changes for six months, what happens?
8. Who else needs to approve edits or the budget?`],
  ['dc-money', 'discovery', 'Call', 'single', 'Discovery: ngân sách, timeline, bước tiếp theo', 'Hỏi trước khi đưa giá. Nói giá xong thì im lặng.',
    `1. How many videos a month would make this feel solved?
2. When do you need the first one?
3. Have you set aside a budget range for editing?
4. If the first month goes well, what would you want to add?

I'll send a short summary today with scope, price and start date. You can change anything that's off.`],
]

export const DEFAULT_SCRIPTS = (): ScriptTemplate[] =>
  ROWS.map(([id, category, channel, labelType, title, vietnameseNote, englishBody, nicheTag]) => ({
    id: `sc_${id}`, category, channel, labelType, title, vietnameseNote, englishBody, nicheTag: nicheTag ?? '', usageCount: 0, replyCount: 0,
  }))
