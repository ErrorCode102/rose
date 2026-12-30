# Rose Day ✦ Starlight Particle Bouquet

เว็บแอปหน้าเดียว (Single-page App) แสดง **ช่อกุหลาบสไตล์ Particle / Starlight Pixel Art** บนพื้นหลังดำสนิท `#000000` — สร้างจากดอกกุหลาบ (จุดแสงสีแดงสด/แดงเข้ม ทรงกลมฟู), กระดาษห่อช่อสีขาวโปร่งแสงพร้อมรอยยับ, โบว์ริบบิ้นสีทองอ่อน ทั้งหมดประกอบจากหลายพันจุดแสง (particles) บน HTML5 Canvas

## ลำดับอนิเมชัน

1. ความมืด + ละอองดาวสีขาวระยิบระยับลอยช้า ๆ
2. จุดแสงแดง/ขาว/ทองหมุนวนเข้ามา ค่อย ๆ ก่อรูปช่อกุหลาบภายใน ~3.5 วินาที
3. ช่อดอกไม้ลอยขยับเบา ๆ + ประกายดาววิบวับรอบช่อตลอดเวลา
4. เลื่อนเมาส์ / แตะหน้าจอเพื่อหมุนมุมมองเล็กน้อย
5. ปุ่ม "เล่นซ้ำ" โปร่งแสงมุมล่างขวาเพื่อเริ่มอนิเมชันใหม่

## เส้นทาง (Routing)

- `/` — หน้าแรก
- `#/rose_day` — เส้นทาง hash แสดงฉากเดียวกัน

ใช้ hash routing ฝั่ง client เท่านั้น จึงไม่ต้องตั้งค่า server เพิ่มเติม (ไฟล์ `vercel.json` มี rewrite ทุก path ไปที่ `index.html` เผื่อกรณีเข้าด้วย path ตรง ๆ เช่น `/rose_day`)

## โครงสร้างไฟล์

```
├── index.html          # หน้าเดียว, พื้นหลังดำสนิท
├── package.json
├── vite.config.js
├── vercel.json         # SPA rewrite สำหรับ Vercel
└── src/
    ├── main.jsx        # entry point
    ├── styles.css      # เฉพาะปุ่ม Replay + layout เต็มจอ
    ├── App.jsx         # hash router (/ และ #/rose_day)
    └── RoseScene.jsx   # Canvas particle engine + geometry ทั้งช่อดอกไม้
```

## คำสั่งรัน

ต้องมี Node.js 18+

```bash
npm install     # ติดตั้ง dependencies (ครั้งแรกครั้งเดียว)
npm run dev     # dev server → http://localhost:5173  และ http://localhost:5173/#/rose_day
npm run build   # สร้าง production build ที่ dist/
npm run preview # ทดสอบ build จริงก่อน deploy
```

## Deploy ขึ้น Vercel

### วิธีที่ 1 — Git (แนะนำ)

1. push โปรเจกต์นี้ขึ้น GitHub/GitLab/Bitbucket
2. ไปที่ [vercel.com/new](https://vercel.com/new) → Import  repository
3. Vercel ตรวจพบ Vite อัตโนมัติ:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`
4. กด **Deploy** — ใช้งานได้ทั้ง `/` และ `/#/rose_day`

### วิธีที่ 2 — Vercel CLI

```bash
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production deployment
```

ไม่ต้องตั้งค่า environment variable ใด ๆ เพิ่ม

## หมายเหตุทางเทคนิค

- เอนจินเขียนเองบน Canvas 2D (ไม่พึ่ง Three.js) เพื่อให้ไฟล์เบาและโหลดเร็วที่สุด — particle แต่ละจุดมี flight orbit, delay, lighting, depth-sorting และ perspective projection ของตัวเอง
- ดอกกุหลาบแต่ละดอกสุ่มจุดแบบ Fibonacci sphere พร้อมแถบเงากลีบ (petal banding) และ fake directional light
- กระดาษห่อเป็นวงแหวน (cone rings) พร้อม noise รอยยับและ alpha ต่ำกว่าปกติเพื่อความโปร่งแสง
- รองรับ responsive เต็มจอทั้งมือถือและคอมพิวเตอร์ (devicePixelRatio สูงสุด 2x เพื่อคุมประสิทธิภาพ)
