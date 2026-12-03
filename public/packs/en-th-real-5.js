// Real-life words, part 5 (world 28). Same compact format as en-th-real-1.js:
// lessons: [title, icon, "word|meaning|example|example meaning", ...]  — each world gets an automatic boss.
// New worlds go at the END: progress is saved per stage id and a stage opens when the one before it is passed,
// so inserting a world in the middle would lock players out of the worlds after it.
window.PACKS["en-th"].worlds.push(
  {
    id: "w28", title: "ฤดูกาลและการแต่งตัว", icon: "👕", hue: 200, boss: { title: "บอสนักออกแบบ", icon: "🦜" },
    lessons: [
      ["สี่ฤดู", "🌸", "spring|ฤดูใบไม้ผลิ|Flowers bloom in spring.|ดอกไม้บานในฤดูใบไม้ผลิ", "summer|ฤดูร้อน|We go to the beach in summer.|เราไปทะเลในฤดูร้อน", "autumn|ฤดูใบไม้ร่วง|The leaves turn red in autumn.|ใบไม้เปลี่ยนเป็นสีแดงในฤดูใบไม้ร่วง", "winter|ฤดูหนาว|It snows in winter in Japan.|ที่ญี่ปุ่นหิมะตกในฤดูหนาว"],
      ["ท้องฟ้าวันนี้", "🌦️", "sunny|แดดออก / อากาศแจ่มใส|It's sunny today.|วันนี้แดดออก", "rainy|ฝนตก / มีฝน|It was a rainy day.|วันนั้นเป็นวันที่ฝนตก", "windy|ลมแรง|It's too windy to ride a bike.|ลมแรงเกินกว่าจะปั่นจักรยาน", "fog|หมอก|The fog is thick this morning.|เช้านี้หมอกลงหนา"],
      ["อากาศสุดขั้ว", "❄️", "snow|หิมะ|I want to see snow.|ฉันอยากเห็นหิมะ", "lightning|ฟ้าแลบ / ฟ้าผ่า|Lightning hit the tree.|ฟ้าผ่าต้นไม้", "forecast|พยากรณ์อากาศ|The forecast says it will rain.|พยากรณ์อากาศบอกว่าฝนจะตก", "drought|ภัยแล้ง|Farmers worry about the drought.|ชาวนากังวลเรื่องภัยแล้ง"],
      ["กันแดด", "😎", "sunscreen|ครีมกันแดด|Don't forget your sunscreen.|อย่าลืมครีมกันแดดนะ", "sunglasses|แว่นกันแดด|I left my sunglasses in the car.|ฉันลืมแว่นกันแดดไว้ในรถ", "hat|หมวก|Wear a hat in the sun.|ใส่หมวกเวลาอยู่กลางแดด", "shorts|กางเกงขาสั้น|He wears shorts at home.|เขาใส่กางเกงขาสั้นอยู่บ้าน"],
      ["กันหนาว", "🧤", "jacket|เสื้อแจ็กเก็ต|Take a jacket, it's cold outside.|เอาแจ็กเก็ตไปด้วย ข้างนอกหนาว", "sweater|เสื้อกันหนาวไหมพรม|My grandmother made this sweater.|ยายถักเสื้อไหมพรมตัวนี้ให้", "gloves|ถุงมือ|Put on your gloves.|ใส่ถุงมือซะ", "scarf|ผ้าพันคอ|This scarf is very warm.|ผ้าพันคอผืนนี้อุ่นมาก"],
      ["ออกไปข้างนอก", "🌂", "coat|เสื้อโค้ท|Hang your coat by the door.|แขวนเสื้อโค้ทไว้ข้างประตู", "boots|รองเท้าบูท|These boots are good for rain.|รองเท้าบูทคู่นี้เหมาะกับหน้าฝน", "raincoat|เสื้อกันฝน|Wear a raincoat on the motorcycle.|ใส่เสื้อกันฝนตอนขี่มอเตอร์ไซค์", "socks|ถุงเท้า|I need clean socks.|ฉันต้องการถุงเท้าที่สะอาด"],
      ["ในตู้เสื้อผ้า", "🛍️", "T-shirt|เสื้อยืด|I bought a T-shirt at the market.|ฉันซื้อเสื้อยืดที่ตลาด", "skirt|กระโปรง|She wears a long skirt.|เธอใส่กระโปรงยาว", "belt|เข็มขัด|This belt is too long.|เข็มขัดเส้นนี้ยาวเกินไป", "uniform|เครื่องแบบ / ชุดยูนิฟอร์ม|Students wear a uniform.|นักเรียนใส่เครื่องแบบ"],
      ["รายละเอียดเสื้อ", "🔍", "button|กระดุม|A button fell off my shirt.|กระดุมเสื้อฉันหลุด", "zipper|ซิป|The zipper is stuck.|ซิปติด", "pocket|กระเป๋า (เสื้อ/กางเกง)|My phone is in my pocket.|โทรศัพท์อยู่ในกระเป๋าฉัน", "sleeve|แขนเสื้อ|Roll up your sleeves.|พับแขนเสื้อขึ้น"],
      ["ดูแลเสื้อผ้า", "🧺", "iron|เตารีด|The iron is hot.|เตารีดร้อน", "hanger|ไม้แขวนเสื้อ|Put the shirt on a hanger.|แขวนเสื้อไว้บนไม้แขวน", "wardrobe|ตู้เสื้อผ้า|My wardrobe is full.|ตู้เสื้อผ้าของฉันเต็มแล้ว", "cotton|ผ้าฝ้าย|This shirt is made of cotton.|เสื้อตัวนี้ทำจากผ้าฝ้าย"],
      ["ใส่พอดีไหม", "📏", "loose|หลวม|These jeans are loose.|กางเกงยีนส์ตัวนี้หลวม", "tight|คับ / แน่น|My shoes are too tight.|รองเท้าฉันคับเกินไป", "style|สไตล์|I like your style.|ฉันชอบสไตล์ของคุณ", "striped|ลายทาง|He has a striped shirt.|เขามีเสื้อลายทาง"],
      ["แต่งตัวไปงาน", "👔", "tie|เนคไท|You must wear a tie to work.|คุณต้องผูกเนคไทไปทำงาน", "perfume|น้ำหอม|Your perfume smells nice.|น้ำหอมของคุณกลิ่นหอมดี", "leather|หนัง (วัสดุ)|This bag is real leather.|กระเป๋าใบนี้เป็นหนังแท้", "fashion|แฟชั่น|She works in fashion.|เธอทำงานด้านแฟชั่น"]
    ]
  }
);
