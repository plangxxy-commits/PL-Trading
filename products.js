/* ==========================================================================
   PL Trading — Product Data Module
   products.js

   ไฟล์นี้เป็นแหล่งข้อมูลสินค้าเพียงแหล่งเดียวของทั้งเว็บไซต์ (Catalog + Admin)
   - PRODUCT_CATEGORIES: หมวดหมู่สินค้าคงที่ 7 หมวด
   - DEFAULT_PRODUCTS: ข้อมูลสินค้าเริ่มต้น (ใช้เมื่อยังไม่มีการแก้ไขผ่าน Admin)
   - loadProducts() / saveProducts() / resetProducts(): ตัวช่วยอ่าน-เขียนข้อมูล
     สินค้าใน localStorage เพื่อจำลอง "ฐานข้อมูล" ของระบบ Admin แบบ Prototype

   โครงสร้าง Product Object:
   {
     id, productCode,      // รหัสสินค้า (ใช้ค่าเดียวกัน)
     name,                 // ชื่อสินค้า / กลุ่มสินค้า
     category,              // category id (อ้างอิง PRODUCT_CATEGORIES)
     categoryName,          // ชื่อหมวดหมู่ภาษาไทย (denormalized เพื่อ Search/Export ง่าย)
     brand,                 // อาจว่างเปล่า หรือมีหลายแบรนด์คั่นด้วย " / "
     description,
     specifications: [],    // รายการสเปคแบบ Array ของข้อความ (ไม่มีก็ได้)
     unit,
     image,                  // path หรือ Base64 Data URL, "" = ยังไม่มีรูป
     active                  // true = แสดงในหน้าลูกค้า, false = ซ่อน
   }

   หมายเหตุอนาคต: หากต้องการย้ายไปใช้ Backend/Database จริง
   ให้แทนที่ loadProducts() ด้วยการ fetch('/api/products') และคง field
   เดิมไว้ทั้งหมด เพื่อไม่ต้องแก้ไข script.js / admin.js
   ========================================================================== */

/* ============ STORAGE KEY ============ */
const PL_PRODUCTS_STORAGE_KEY = "pl_products";

/* ============ CATEGORIES (Fixed, 7 หมวด) ============ */
const PRODUCT_CATEGORIES = [
  {
    id: "paper-printing",
    nameTh: "กระดาษและงานพิมพ์",
    nameEn: "Paper & Printing Products",
    icon: '<path d="M7 3h8l4 4v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M15 3v4h4"/>'
  },
  {
    id: "filing-storage",
    nameTh: "จัดเก็บเอกสาร",
    nameEn: "Filing & Storage",
    icon: '<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7z"/>'
  },
  {
    id: "stationery-tools",
    nameTh: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    nameEn: "Stationery & General Tools",
    icon: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M13 8l3 3"/>'
  },
  {
    id: "it-consumables",
    nameTh: "อุปกรณ์คอมพิวเตอร์และไอที",
    nameEn: "IT Consumables & Office Tech",
    icon: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>'
  },
  {
    id: "office-electronics",
    nameTh: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    nameEn: "Office Electronics",
    icon: '<path d="M9 7V3M15 7V3"/><path d="M6 7h12v4a6 6 0 0 1-6 6 6 6 0 0 1-6-6V7z"/><path d="M12 17v4"/>'
  },
  {
    id: "office-furniture",
    nameTh: "เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน",
    nameEn: "Office Furniture",
    icon: '<path d="M5 10V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4"/><path d="M4 10h16v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6z"/><path d="M6 17v3M18 17v3"/>'
  },
  {
    id: "hygiene-breakroom",
    nameTh: "อุปกรณ์ทำความสะอาดและสวัสดิการ",
    nameEn: "Hygiene & Breakroom Supplies",
    icon: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'
  }
];

function getCategoryById(id) {
  return PRODUCT_CATEGORIES.find(c => c.id === id) || null;
}

/* ============ DEFAULT PRODUCT DATA ============
   สินค้าถูกจัดเป็น "กลุ่มสินค้า" ตามที่ตกลงไว้ ยังไม่ต้องแตกเป็นราย SKU/Brand
   ทุกตัวเริ่มต้น image:"" (ยังไม่มีรูปจริง) และ active:true */
const DEFAULT_PRODUCTS = [
  /* ---------- 1. กระดาษและงานพิมพ์ (paper-printing) ---------- */
  {
    id: "PAP-001", productCode: "PAP-001",
    name: "กระดาษถ่ายเอกสาร A4 / A3 / B4",
    category: "paper-printing", categoryName: "กระดาษและงานพิมพ์",
    brand: "",
    description: "กระดาษถ่ายเอกสารสำหรับงานสำนักงาน รองรับขนาด A4, A3 และ B4",
    specifications: ["ขนาด: A4 / A3 / B4", "น้ำหนัก: 70 / 80 แกรม"],
    unit: "รีม", image: "", active: true
  },
  {
    id: "PAP-002", productCode: "PAP-002",
    name: "กระดาษปก / กระดาษการ์ดขาว-สี",
    category: "paper-printing", categoryName: "กระดาษและงานพิมพ์",
    brand: "",
    description: "กระดาษปกและกระดาษการ์ดสำหรับงานทำปกเอกสารหรืองานตกแต่ง",
    specifications: ["น้ำหนัก: 120 - 210 แกรม", "มีทั้งสีขาวและสีต่างๆ"],
    unit: "รีม", image: "", active: true
  },
  {
    id: "PAP-003", productCode: "PAP-003",
    name: "กระดาษต่อเนื่อง",
    category: "paper-printing", categoryName: "กระดาษและงานพิมพ์",
    brand: "",
    description: "กระดาษต่อเนื่องสำหรับพิมพ์ใบเสร็จ / ใบเสร็จรับเงินระบบคอมพิวเตอร์",
    specifications: [],
    unit: "กล่อง", image: "", active: true
  },
  {
    id: "PAP-004", productCode: "PAP-004",
    name: "ซองจดหมายและซองเอกสาร",
    category: "paper-printing", categoryName: "กระดาษและงานพิมพ์",
    brand: "",
    description: "ซองจดหมายและซองเอกสารหลากหลายประเภทสำหรับงานสำนักงาน",
    specifications: ["ซองขาว", "ซองตราครุฑ", "ซองสีน้ำตาล KA / KI", "ขนาด C4", "ขนาด C5", "ขนาด DL"],
    unit: "แพ็ค", image: "", active: true
  },
  {
    id: "PAP-005", productCode: "PAP-005",
    name: "สมุดเสนอเซ็น / สมุดบันทึกข้อความ / สมุดบัญชี 5 รู",
    category: "paper-printing", categoryName: "กระดาษและงานพิมพ์",
    brand: "",
    description: "สมุดสำหรับงานเอกสารสำนักงาน เช่น สมุดเสนอเซ็น สมุดบันทึกข้อความ และสมุดบัญชี 5 รู",
    specifications: [],
    unit: "เล่ม", image: "", active: true
  },
  {
    id: "PAP-006", productCode: "PAP-006",
    name: "แบบฟอร์มสำเร็จรูป",
    category: "paper-printing", categoryName: "กระดาษและงานพิมพ์",
    brand: "",
    description: "แบบฟอร์มสำเร็จรูปสำหรับงานสำนักงาน เช่น ใบเสร็จรับเงิน ใบส่งของ ใบเบิกวัสดุ",
    specifications: ["ใบเสร็จรับเงิน", "ใบส่งของ", "ใบเบิกวัสดุ"],
    unit: "เล่ม", image: "", active: true
  },

  /* ---------- 2. จัดเก็บเอกสาร (filing-storage) ---------- */
  {
    id: "FIL-001", productCode: "FIL-001",
    name: "แฟ้มสันกว้าง",
    category: "filing-storage", categoryName: "จัดเก็บเอกสาร",
    brand: "ตราช้าง / Horse / Elephant",
    description: "แฟ้มปกแข็งสันกว้าง เหมาะสำหรับจัดเก็บเอกสารจำนวนมาก",
    specifications: ["ความกว้างสัน 2 นิ้ว", "ความกว้างสัน 3 นิ้ว"],
    unit: "เล่ม", image: "", active: true
  },
  {
    id: "FIL-002", productCode: "FIL-002",
    name: "แฟ้มโชว์เอกสาร / แฟ้มเติมรีฟิลได้",
    category: "filing-storage", categoryName: "จัดเก็บเอกสาร",
    brand: "",
    description: "แฟ้มโชว์เอกสารแบบใส และแฟ้มที่สามารถเติมซองรีฟิลได้",
    specifications: [],
    unit: "เล่ม", image: "", active: true
  },
  {
    id: "FIL-003", productCode: "FIL-003",
    name: "แฟ้มหนีบ / แฟ้มซองกระดุม / แฟ้มซิปผ้า",
    category: "filing-storage", categoryName: "จัดเก็บเอกสาร",
    brand: "",
    description: "แฟ้มหนีบ แฟ้มซองกระดุม และแฟ้มซิปผ้าสำหรับจัดเก็บเอกสาร",
    specifications: [],
    unit: "เล่ม", image: "", active: true
  },
  {
    id: "FIL-004", productCode: "FIL-004",
    name: "แฟ้มแขวน",
    category: "filing-storage", categoryName: "จัดเก็บเอกสาร",
    brand: "",
    description: "แฟ้มแขวนสำหรับตู้เหล็กเก็บเอกสาร",
    specifications: [],
    unit: "แพ็ค", image: "", active: true
  },
  {
    id: "FIL-005", productCode: "FIL-005",
    name: "กล่องเก็บเอกสารกระดาษ / กล่องพลาสติกใส่เอกสาร",
    category: "filing-storage", categoryName: "จัดเก็บเอกสาร",
    brand: "",
    description: "กล่องสำหรับจัดเก็บเอกสาร ทั้งชนิดกระดาษและพลาสติก",
    specifications: [],
    unit: "กล่อง", image: "", active: true
  },
  {
    id: "FIL-006", productCode: "FIL-006",
    name: "ตะกร้าจัดเก็บเอกสาร 3 ชั้น",
    category: "filing-storage", categoryName: "จัดเก็บเอกสาร",
    brand: "",
    description: "ตะกร้าจัดเก็บเอกสาร 3 ชั้น สำหรับจัดระเบียบเอกสารบนโต๊ะทำงาน",
    specifications: ["วัสดุพลาสติก", "วัสดุเหล็ก"],
    unit: "ชุด", image: "", active: true
  },

  /* ---------- 3. เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป (stationery-tools) ---------- */
  {
    id: "STA-001", productCode: "STA-001",
    name: "ปากกาลูกลื่น / ปากกาเคมี Permanent / ปากกาไฮไลท์",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "ปากกาสำหรับงานเขียนและงานเอกสารทั่วไป ครบทั้งปากกาลูกลื่น ปากกาเคมี และปากกาไฮไลท์",
    specifications: [],
    unit: "กล่อง", image: "", active: true
  },
  {
    id: "STA-002", productCode: "STA-002",
    name: "ลวดเย็บกระดาษ / เครื่องเย็บกระดาษ",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "ลวดเย็บและเครื่องเย็บกระดาษหลายขนาด รองรับงานเข้าเล่ม",
    specifications: ["ขนาดเล็ก", "ขนาดกลาง", "Heavy Duty", "สำหรับงานเข้าเล่ม"],
    unit: "ชิ้น", image: "", active: true
  },
  {
    id: "STA-003", productCode: "STA-003",
    name: "เครื่องเจาะกระดาษ",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "เครื่องเจาะกระดาษสำหรับงานเอกสาร",
    specifications: ["2 รู", "4 รู", "เครื่องเจาะปรับระดับ"],
    unit: "เครื่อง", image: "", active: true
  },
  {
    id: "STA-004", productCode: "STA-004",
    name: "ตรายางหมึกในตัว / ตรายางธรรมดา",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "ตรายางหมึกในตัวและตรายางธรรมดา มีบริการรับสั่งทำตามแบบหน่วยงาน รวมถึงแท่นประทับตราและหมึกเติม",
    specifications: ["แท่นประทับตรา", "หมึกเติม"],
    unit: "ชิ้น", image: "", active: true
  },
  {
    id: "STA-005", productCode: "STA-005",
    name: "เทปกาว / เทปใส / กาวน้ำ / กาวแท่ง / เทปย่น Masking Tape",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "อุปกรณ์กาวและเทปสำหรับงานสำนักงานและงานแพ็คเอกสาร",
    specifications: [],
    unit: "ชิ้น", image: "", active: true
  },
  {
    id: "STA-006", productCode: "STA-006",
    name: "กรรไกร / คัตเตอร์ / ใบมีดคัตเตอร์ / แผ่นรองตัด",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "อุปกรณ์ตัดสำหรับงานสำนักงาน ทั้งกรรไกร คัตเตอร์ ใบมีด และแผ่นรองตัด",
    specifications: [],
    unit: "ชิ้น", image: "", active: true
  },
  {
    id: "STA-007", productCode: "STA-007",
    name: "คลิปดำหนีบกระดาษ / คลิปเสียบกระดาษ / เข็มหมุด",
    category: "stationery-tools", categoryName: "เครื่องเขียนและอุปกรณ์สำนักงานทั่วไป",
    brand: "",
    description: "อุปกรณ์หนีบและยึดกระดาษสำหรับงานเอกสาร",
    specifications: [],
    unit: "กล่อง", image: "", active: true
  },

  /* ---------- 4. อุปกรณ์คอมพิวเตอร์และไอที (it-consumables) ---------- */
  {
    id: "ITC-001", productCode: "ITC-001",
    name: "ตลับหมึกพิมพ์ Toner / Ink Cartridge",
    category: "it-consumables", categoryName: "อุปกรณ์คอมพิวเตอร์และไอที",
    brand: "HP / Canon / Epson / Brother",
    description: "ตลับหมึกพิมพ์แท้สำหรับเครื่องพิมพ์สำนักงาน เน้นของแท้ (Original)",
    specifications: ["แบรนด์ HP", "แบรนด์ Canon", "แบรนด์ Epson", "แบรนด์ Brother"],
    unit: "ตลับ", image: "", active: true
  },
  {
    id: "ITC-002", productCode: "ITC-002",
    name: "ปลั๊กไฟพ่วงมาตรฐาน มอก.",
    category: "it-consumables", categoryName: "อุปกรณ์คอมพิวเตอร์และไอที",
    brand: "",
    description: "ปลั๊กไฟพ่วงได้มาตรฐาน มอก. สำหรับงานสำนักงาน",
    specifications: ["3 ช่อง", "5 ช่อง", "สายยาว 3-5 เมตร"],
    unit: "ตัว", image: "", active: true
  },
  {
    id: "ITC-003", productCode: "ITC-003",
    name: "แฟลชไดรฟ์ / External Hard Drive",
    category: "it-consumables", categoryName: "อุปกรณ์คอมพิวเตอร์และไอที",
    brand: "",
    description: "อุปกรณ์จัดเก็บข้อมูลแบบพกพา",
    specifications: [],
    unit: "ชิ้น", image: "", active: true
  },
  {
    id: "ITC-004", productCode: "ITC-004",
    name: "เมาส์ / คีย์บอร์ด",
    category: "it-consumables", categoryName: "อุปกรณ์คอมพิวเตอร์และไอที",
    brand: "",
    description: "เมาส์และคีย์บอร์ดสำหรับใช้งานสำนักงาน",
    specifications: ["แบบมีสาย", "แบบไร้สาย"],
    unit: "ชิ้น", image: "", active: true
  },
  {
    id: "ITC-005", productCode: "ITC-005",
    name: "สายเชื่อมต่อ",
    category: "it-consumables", categoryName: "อุปกรณ์คอมพิวเตอร์และไอที",
    brand: "",
    description: "สายเชื่อมต่ออุปกรณ์คอมพิวเตอร์และไอที",
    specifications: ["HDMI", "VGA", "USB-C", "LAN"],
    unit: "เส้น", image: "", active: true
  },
  {
    id: "ITC-006", productCode: "ITC-006",
    name: "แผ่น CD-R / DVD-R และซองใส่แผ่น",
    category: "it-consumables", categoryName: "อุปกรณ์คอมพิวเตอร์และไอที",
    brand: "",
    description: "แผ่นบันทึกข้อมูล CD-R / DVD-R พร้อมซองใส่แผ่น",
    specifications: [],
    unit: "กล่อง", image: "", active: true
  },

  /* ---------- 5. เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน (office-electronics) ---------- */
  {
    id: "ELC-001", productCode: "ELC-001",
    name: "เครื่องทำลายเอกสาร",
    category: "office-electronics", categoryName: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    brand: "",
    description: "เครื่องทำลายเอกสาร รองรับการย่อยระดับความลับ",
    specifications: [],
    unit: "เครื่อง", image: "", active: true
  },
  {
    id: "ELC-002", productCode: "ELC-002",
    name: "เครื่องเคลือบบัตร / แผ่นพลาสติกเคลือบเอกสาร",
    category: "office-electronics", categoryName: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    brand: "",
    description: "เครื่องเคลือบบัตรและแผ่นพลาสติกสำหรับเคลือบเอกสาร",
    specifications: [],
    unit: "เครื่อง", image: "", active: true
  },
  {
    id: "ELC-003", productCode: "ELC-003",
    name: "เครื่องเข้าเล่มสันเกลียว / สันห่วง",
    category: "office-electronics", categoryName: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    brand: "",
    description: "เครื่องเข้าเล่มเอกสารแบบสันเกลียวและสันห่วง",
    specifications: [],
    unit: "เครื่อง", image: "", active: true
  },
  {
    id: "ELC-004", productCode: "ELC-004",
    name: "เครื่องคิดเลข",
    category: "office-electronics", categoryName: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    brand: "",
    description: "เครื่องคิดเลขสำหรับงานสำนักงานและงานบัญชี",
    specifications: ["12 หลัก", "14 หลัก", "ชนิดพิมพ์กระดาษ"],
    unit: "เครื่อง", image: "", active: true
  },
  {
    id: "ELC-005", productCode: "ELC-005",
    name: "พัดลมตั้งพื้น / พัดลมโคจร",
    category: "office-electronics", categoryName: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    brand: "",
    description: "พัดลมสำหรับสำนักงาน ทั้งแบบตั้งพื้นและพัดลมโคจร",
    specifications: [],
    unit: "ตัว", image: "", active: true
  },
  {
    id: "ELC-006", productCode: "ELC-006",
    name: "กาน้ำร้อนไฟฟ้า / กาต้มน้ำอุ่น",
    category: "office-electronics", categoryName: "เครื่องใช้ไฟฟ้าและเครื่องจักรอุปกรณ์สำนักงาน",
    brand: "",
    description: "กาต้มน้ำไฟฟ้าสำหรับสำนักงาน",
    specifications: [],
    unit: "ตัว", image: "", active: true
  },

  /* ---------- 6. เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน (office-furniture) ---------- */
  {
    id: "FUR-001", productCode: "FUR-001",
    name: "โต๊ะทำงาน / โต๊ะประชุม / โต๊ะพับจัดเลี้ยง",
    category: "office-furniture", categoryName: "เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน",
    brand: "",
    description: "โต๊ะสำหรับงานสำนักงาน ทั้งโต๊ะทำงาน โต๊ะประชุม และโต๊ะพับจัดเลี้ยง",
    specifications: [],
    unit: "ตัว", image: "", active: true
  },
  {
    id: "FUR-002", productCode: "FUR-002",
    name: "เก้าอี้ทำงานสำนักงาน",
    category: "office-furniture", categoryName: "เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน",
    brand: "",
    description: "เก้าอี้สำนักงานสำหรับงานทำงานทั่วไปและผู้บริหาร",
    specifications: ["ปรับระดับได้", "เก้าอี้ผู้บริหาร"],
    unit: "ตัว", image: "", active: true
  },
  {
    id: "FUR-003", productCode: "FUR-003",
    name: "ตู้เก็บเอกสารเหล็ก",
    category: "office-furniture", categoryName: "เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน",
    brand: "",
    description: "ตู้เหล็กสำหรับจัดเก็บเอกสารสำนักงาน",
    specifications: ["บานเลื่อนกระจก", "บานเลื่อนทึบ", "ตู้ 4 ลิ้นชัก"],
    unit: "ตู้", image: "", active: true
  },
  {
    id: "FUR-004", productCode: "FUR-004",
    name: "กระดานไวท์บอร์ด",
    category: "office-furniture", categoryName: "เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน",
    brand: "",
    description: "กระดานไวท์บอร์ดสำหรับห้องประชุมและห้องทำงาน",
    specifications: ["แบบติดผนัง", "แบบมีล้อเลื่อน"],
    unit: "แผ่น", image: "", active: true
  },
  {
    id: "FUR-005", productCode: "FUR-005",
    name: "ฉากกั้นห้อง / พาร์ทิชัน (Partition)",
    category: "office-furniture", categoryName: "เฟอร์นิเจอร์และครุภัณฑ์สำนักงาน",
    brand: "",
    description: "ฉากกั้นห้องและพาร์ทิชันสำหรับจัดสัดส่วนพื้นที่ทำงาน",
    specifications: [],
    unit: "ชุด", image: "", active: true
  },

  /* ---------- 7. อุปกรณ์ทำความสะอาดและสวัสดิการ (hygiene-breakroom) ---------- */
  {
    id: "HYG-001", productCode: "HYG-001",
    name: "กระดาษทิชชู",
    category: "hygiene-breakroom", categoryName: "อุปกรณ์ทำความสะอาดและสวัสดิการ",
    brand: "",
    description: "กระดาษทิชชูสำหรับสำนักงาน หลายรูปแบบการใช้งาน",
    specifications: ["ม้วนใหญ่ JRT", "กระดาษเช็ดมือ", "แบบกล่อง Pop-up"],
    unit: "แพ็ค", image: "", active: true
  },
  {
    id: "HYG-002", productCode: "HYG-002",
    name: "น้ำยาทำความสะอาด",
    category: "hygiene-breakroom", categoryName: "อุปกรณ์ทำความสะอาดและสวัสดิการ",
    brand: "",
    description: "น้ำยาทำความสะอาดสำหรับสำนักงาน รวมน้ำยาล้างจาน น้ำยาล้างห้องน้ำ น้ำยาถูพื้น และสเปรย์ปรับอากาศ",
    specifications: ["น้ำยาล้างจาน", "น้ำยาล้างห้องน้ำ", "น้ำยาถูพื้น", "สเปรย์ปรับอากาศ"],
    unit: "ขวด", image: "", active: true
  },
  {
    id: "HYG-003", productCode: "HYG-003",
    name: "ถุงขยะ",
    category: "hygiene-breakroom", categoryName: "อุปกรณ์ทำความสะอาดและสวัสดิการ",
    brand: "",
    description: "ถุงขยะสำหรับสำนักงาน",
    specifications: ["ถุงขยะดำ", "ถุงขยะแดง (สำหรับขยะติดเชื้อ)"],
    unit: "แพ็ค", image: "", active: true
  },
  {
    id: "HYG-004", productCode: "HYG-004",
    name: "ชุดกาแฟ / ชา / เครื่องดื่มสวัสดิการ / แก้วกระดาษ",
    category: "hygiene-breakroom", categoryName: "อุปกรณ์ทำความสะอาดและสวัสดิการ",
    brand: "",
    description: "ชุดเครื่องดื่มสวัสดิการสำหรับงานประชุม เช่น กาแฟ ชา และแก้วกระดาษ",
    specifications: [],
    unit: "ชุด", image: "", active: true
  },
  {
    id: "HYG-005", productCode: "HYG-005",
    name: "เจลแอลกอฮอล์ / หน้ากากอนามัย",
    category: "hygiene-breakroom", categoryName: "อุปกรณ์ทำความสะอาดและสวัสดิการ",
    brand: "",
    description: "เจลแอลกอฮอล์ล้างมือและหน้ากากอนามัยสำหรับสำนักงาน",
    specifications: [],
    unit: "ชิ้น", image: "", active: true
  }
];

/* ============ STORAGE HELPERS ============
   Prototype persistence: ใช้ localStorage แทนฐานข้อมูลจริง
   loadProducts() คืนค่าเป็น "สำเนา" เสมอ เพื่อไม่ให้โค้ดภายนอกแก้ไข
   DEFAULT_PRODUCTS โดยไม่ตั้งใจ (แก้แล้วต้อง saveProducts() เพื่อบันทึกจริง) */
function loadProducts() {
  try {
    const raw = localStorage.getItem(PL_PRODUCTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn("ไม่สามารถอ่านข้อมูลสินค้าจาก localStorage ได้ ใช้ข้อมูลเริ่มต้นแทน", e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_PRODUCTS));
}

function saveProducts(productList) {
  localStorage.setItem(PL_PRODUCTS_STORAGE_KEY, JSON.stringify(productList));
}

function resetProducts() {
  localStorage.removeItem(PL_PRODUCTS_STORAGE_KEY);
}
