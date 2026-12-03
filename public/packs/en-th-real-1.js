// Real-life words, part 1 (worlds 4-9). Compact format:
// lessons: [title, icon, "word|meaning|example|example meaning", ...]  — each world gets an automatic boss.
window.PACKS["en-th"].worlds.push(
  {
    id: "w4", title: "ร้านกาแฟและร้านอาหาร", icon: "☕", hue: 25, boss: { title: "บอสเชฟใหญ่", icon: "👨‍🍳" },
    lessons: [
      ["สั่งเครื่องดื่ม", "☕", "coffee|กาแฟ|I drink coffee every morning.|ฉันดื่มกาแฟทุกเช้า", "tea|ชา|Would you like some tea?|รับชาไหม", "milk|นม|Add some milk, please.|ใส่นมหน่อย", "ice|น้ำแข็ง|No ice, please.|ไม่ใส่น้ำแข็งนะ"],
      ["สั่งอาหาร", "🍽️", "order|สั่ง (อาหาร)|Are you ready to order?|พร้อมสั่งอาหารหรือยัง", "table|โต๊ะ|A table for two, please.|ขอโต๊ะสำหรับสองคน", "waiter|พนักงานเสิร์ฟ|The waiter is very friendly.|พนักงานเสิร์ฟเป็นมิตรมาก", "dish|อาหารหนึ่งจาน|This dish is famous here.|อาหารจานนี้ขึ้นชื่อที่นี่"],
      ["รสชาติ", "😋", "delicious|อร่อยมาก|The soup is delicious.|ซุปอร่อยมาก", "salty|เค็ม|It is too salty.|มันเค็มเกินไป", "sour|เปรี้ยว|Lime is sour.|มะนาวเปรี้ยว", "bitter|ขม|This coffee is bitter.|กาแฟนี้ขม"],
      ["มื้ออาหาร", "🍳", "breakfast|อาหารเช้า|I eat breakfast at seven.|ฉันกินอาหารเช้าตอนเจ็ดโมง", "lunch|อาหารกลางวัน|Let's have lunch together.|กินข้าวกลางวันด้วยกันเถอะ", "dinner|อาหารเย็น|Dinner is ready.|อาหารเย็นพร้อมแล้ว", "snack|ของว่าง|I want a small snack.|ฉันอยากกินของว่างนิดหน่อย"],
      ["ภาชนะ", "🥄", "spoon|ช้อน|Can I have a spoon?|ขอช้อนหน่อยได้ไหม", "fork|ส้อม|Use a fork and spoon.|ใช้ช้อนส้อม", "glass|แก้ว (ใส)|A glass of water, please.|ขอน้ำหนึ่งแก้ว", "plate|จาน|The plate is hot.|จานร้อน"],
      ["ผลไม้", "🍉", "fruit|ผลไม้|I eat fruit every day.|ฉันกินผลไม้ทุกวัน", "banana|กล้วย|Monkeys like bananas.|ลิงชอบกล้วย", "mango|มะม่วง|Mango sticky rice is sweet.|ข้าวเหนียวมะม่วงหวาน", "orange|ส้ม|I'd like orange juice.|ฉันอยากได้น้ำส้ม"],
      ["เนื้อสัตว์และเส้น", "🍜", "pork|เนื้อหมู|I don't eat pork.|ฉันไม่กินหมู", "beef|เนื้อวัว|The beef is tender.|เนื้อวัวนุ่ม", "shrimp|กุ้ง|Shrimp is my favorite.|กุ้งเป็นของโปรดของฉัน", "noodles|ก๋วยเตี๋ยว / เส้น|I had noodles for lunch.|ฉันกินก๋วยเตี๋ยวเป็นมื้อกลางวัน"],
      ["ของกินทั่วไป", "🥖", "vegetable|ผัก|Eat more vegetables.|กินผักให้มากขึ้น", "bread|ขนมปัง|I eat bread with butter.|ฉันกินขนมปังกับเนย", "soup|ซุป|This soup is hot.|ซุปนี้ร้อน", "sugar|น้ำตาล|No sugar, please.|ไม่ใส่น้ำตาลนะ"],
      ["จ่ายเงินที่ร้าน", "🧾", "cash|เงินสด|Can I pay in cash?|จ่ายเงินสดได้ไหม", "receipt|ใบเสร็จรับเงิน|Here is your receipt.|นี่ใบเสร็จของคุณ", "tip|ทิป|We left a tip.|เราให้ทิปไว้", "change|เงินทอน|Keep the change.|ไม่ต้องทอน"],
      ["ขอเพิ่ม-พอแล้ว", "🙋", "would like|ต้องการ (แบบสุภาพ)|I would like a coffee.|ฉันต้องการกาแฟหนึ่งแก้ว", "take away|สั่งกลับบ้าน|For here or take away?|ทานที่นี่หรือกลับบ้าน", "enough|พอ / เพียงพอ|That's enough, thank you.|พอแล้ว ขอบคุณ", "more|เพิ่ม / มากขึ้น|Can I have more rice?|ขอข้าวเพิ่มได้ไหม"],
      ["หลังกินอิ่ม", "🤤", "full|อิ่ม|I'm full.|ฉันอิ่มแล้ว", "thirsty|หิวน้ำ|I'm thirsty.|ฉันหิวน้ำ", "favorite|ที่ชอบที่สุด|Pizza is my favorite food.|พิซซ่าเป็นอาหารที่ฉันชอบที่สุด", "taste|รสชาติ / ชิม|Taste this!|ชิมนี่สิ"]
    ]
  },
  {
    id: "w5", title: "โรงแรมและที่พัก", icon: "🏨", hue: 200, boss: { title: "บอสโรงแรมผีสิง", icon: "👻" },
    lessons: [
      ["เช็กอิน", "🛎️", "check in|เช็กอิน|I want to check in.|ฉันต้องการเช็กอิน", "check out|เช็กเอาต์|Check out is at noon.|เช็กเอาต์ตอนเที่ยง", "reservation|การจอง|I have a reservation.|ฉันจองไว้แล้ว", "key|กุญแจ|Here is your room key.|นี่กุญแจห้องของคุณ"],
      ["ห้องพัก", "🛏️", "room|ห้อง|My room is on the fifth floor.|ห้องของฉันอยู่ชั้นห้า", "bed|เตียง|The bed is very soft.|เตียงนุ่มมาก", "floor|ชั้น (อาคาร) / พื้น|Which floor is it?|อยู่ชั้นไหน", "elevator|ลิฟต์|Take the elevator.|ขึ้นลิฟต์ไป"],
      ["ของในห้องน้ำ", "🚿", "towel|ผ้าเช็ดตัว|Can I have a clean towel?|ขอผ้าเช็ดตัวผืนใหม่ได้ไหม", "shower|ฝักบัว / อาบน้ำ|The shower is broken.|ฝักบัวเสีย", "pillow|หมอน|I need another pillow.|ฉันต้องการหมอนอีกใบ", "blanket|ผ้าห่ม|The blanket is warm.|ผ้าห่มอุ่น"],
      ["แจ้งปัญหา", "🔧", "broken|เสีย / พัง|The TV is broken.|ทีวีเสีย", "noisy|เสียงดัง|The room is noisy.|ห้องเสียงดัง", "dirty|สกปรก|The floor is dirty.|พื้นสกปรก", "clean|สะอาด / ทำความสะอาด|Please clean my room.|กรุณาทำความสะอาดห้องฉัน"],
      ["บริการโรงแรม", "🧺", "wifi|ไวไฟ|What is the wifi password?|รหัสไวไฟคืออะไร", "password|รหัสผ่าน|I forgot my password.|ฉันลืมรหัสผ่าน", "laundry|บริการซักรีด|Is there a laundry service?|มีบริการซักรีดไหม", "pool|สระว่ายน้ำ|The pool opens at eight.|สระว่ายน้ำเปิดแปดโมง"],
      ["ที่เคาน์เตอร์", "📞", "reception|แผนกต้อนรับ|Please call reception.|กรุณาโทรหาแผนกต้อนรับ", "luggage|สัมภาระ|Can you keep my luggage?|ฝากสัมภาระได้ไหม", "available|ว่าง / มีให้บริการ|Is the room available?|ห้องว่างไหม", "included|รวมอยู่ด้วย|Is breakfast included?|รวมอาหารเช้าไหม"],
      ["บ้านเช่า", "🏠", "apartment|อพาร์ตเมนต์|I live in an apartment.|ฉันอาศัยอยู่ในอพาร์ตเมนต์", "rent|ค่าเช่า / เช่า|The rent is high.|ค่าเช่าแพง", "neighbor|เพื่อนบ้าน|My neighbor is kind.|เพื่อนบ้านของฉันใจดี", "guest|แขก|We have guests tonight.|คืนนี้เรามีแขก"],
      ["ส่วนของอาคาร", "🚪", "door|ประตู|Close the door, please.|ปิดประตูด้วย", "window|หน้าต่าง|Open the window.|เปิดหน้าต่าง", "stairs|บันได|Take the stairs.|ใช้บันได", "entrance|ทางเข้า|The entrance is over there.|ทางเข้าอยู่ตรงนั้น"],
      ["เครื่องใช้ไฟฟ้า", "❄️", "air conditioner|แอร์ / เครื่องปรับอากาศ|Turn on the air conditioner.|เปิดแอร์", "light|ไฟ / แสง|Turn off the light.|ปิดไฟ", "fan|พัดลม|The fan is too slow.|พัดลมหมุนช้าไป", "remote|รีโมต|Where is the remote?|รีโมตอยู่ไหน"],
      ["ระหว่างเข้าพัก", "🌙", "stay|พัก / อยู่|How long will you stay?|คุณจะพักนานเท่าไหร่", "extra|เพิ่มเติม / พิเศษ|Is there an extra charge?|มีค่าใช้จ่ายเพิ่มไหม", "safe|ตู้เซฟ / ปลอดภัย|Put your passport in the safe.|เก็บหนังสือเดินทางไว้ในตู้เซฟ", "view|วิว / ทิวทัศน์|The room has a sea view.|ห้องมีวิวทะเล"],
      ["รีวิวที่พัก", "⭐", "comfortable|สบาย|The bed is comfortable.|เตียงนอนสบาย", "quiet|เงียบ|The hotel is quiet.|โรงแรมเงียบ", "recommend|แนะนำ|I recommend this hotel.|ฉันแนะนำโรงแรมนี้", "service|บริการ|The service is excellent.|บริการยอดเยี่ยม"]
    ]
  },
  {
    id: "w6", title: "การเดินทางและขนส่ง", icon: "🚆", hue: 140, boss: { title: "บอสรถไฟสายมืด", icon: "🦖" },
    lessons: [
      ["ยานพาหนะ", "🚗", "car|รถยนต์|I go to work by car.|ฉันไปทำงานด้วยรถยนต์", "taxi|แท็กซี่|Let's take a taxi.|นั่งแท็กซี่กันเถอะ", "train|รถไฟ|The train is fast.|รถไฟเร็ว", "motorcycle|มอเตอร์ไซค์|He rides a motorcycle.|เขาขี่มอเตอร์ไซค์"],
      ["ยานพาหนะ 2", "🚲", "bicycle|จักรยาน|I ride a bicycle to school.|ฉันขี่จักรยานไปโรงเรียน", "boat|เรือ|We went by boat.|เราไปทางเรือ", "plane|เครื่องบิน|The plane is landing.|เครื่องบินกำลังลงจอด", "subway|รถไฟใต้ดิน|The subway is crowded.|รถไฟใต้ดินคนแน่น"],
      ["บนถนน", "🛣️", "road|ถนน|This road is busy.|ถนนสายนี้รถเยอะ", "traffic|การจราจร|There is a lot of traffic.|รถติดมาก", "corner|หัวมุม|Turn at the corner.|เลี้ยวที่หัวมุม", "bridge|สะพาน|Cross the bridge.|ข้ามสะพาน"],
      ["บอกทาง", "🧭", "straight|ตรงไป|Go straight.|ตรงไป", "turn|เลี้ยว|Turn right at the light.|เลี้ยวขวาที่ไฟแดง", "far|ไกล|Is it far from here?|ไกลจากที่นี่ไหม", "across|ฝั่งตรงข้าม|The bank is across the street.|ธนาคารอยู่ฝั่งตรงข้ามถนน"],
      ["สนามบิน", "✈️", "flight|เที่ยวบิน|My flight is at nine.|เที่ยวบินของฉันเก้าโมง", "gate|ประตูขึ้นเครื่อง|Go to gate 12.|ไปที่ประตู 12", "delay|ล่าช้า|The flight is delayed.|เที่ยวบินล่าช้า", "boarding pass|บัตรขึ้นเครื่อง|Show your boarding pass.|แสดงบัตรขึ้นเครื่อง"],
      ["กระเป๋า", "🧳", "bag|กระเป๋า|My bag is heavy.|กระเป๋าของฉันหนัก", "suitcase|กระเป๋าเดินทาง|I lost my suitcase.|ฉันทำกระเป๋าเดินทางหาย", "heavy|หนัก|This box is heavy.|กล่องนี้หนัก", "pack|จัดกระเป๋า|I need to pack tonight.|คืนนี้ฉันต้องจัดกระเป๋า"],
      ["ตั๋วและค่าโดยสาร", "🎫", "fare|ค่าโดยสาร|How much is the fare?|ค่าโดยสารเท่าไหร่", "one-way|เที่ยวเดียว|A one-way ticket, please.|ขอตั๋วเที่ยวเดียว", "round trip|ไปกลับ|A round trip to Chiang Mai.|ตั๋วไปกลับเชียงใหม่", "seat|ที่นั่ง|Is this seat free?|ที่นั่งนี้ว่างไหม"],
      ["เวลาเดินทาง", "⏱️", "arrive|มาถึง|We arrive at noon.|เราจะถึงตอนเที่ยง", "leave|ออกเดินทาง / จากไป|The bus leaves at five.|รถออกห้าโมง", "wait|รอ|Please wait here.|กรุณารอที่นี่", "miss|พลาด / คิดถึง|I missed the bus.|ฉันตกรถเมล์"],
      ["ขับรถ", "🚦", "drive|ขับรถ|Can you drive?|คุณขับรถเป็นไหม", "park|จอดรถ / สวนสาธารณะ|Where can I park?|จอดรถได้ที่ไหน", "gas station|ปั๊มน้ำมัน|Is there a gas station near here?|แถวนี้มีปั๊มน้ำมันไหม", "license|ใบอนุญาต / ใบขับขี่|Do you have a driving license?|คุณมีใบขับขี่ไหม"],
      ["ความปลอดภัย", "⚠️", "accident|อุบัติเหตุ|There was an accident.|มีอุบัติเหตุ", "careful|ระมัดระวัง|Be careful!|ระวังนะ", "helmet|หมวกกันน็อก|Wear a helmet.|สวมหมวกกันน็อก", "dangerous|อันตราย|This road is dangerous.|ถนนนี้อันตราย"],
      ["ทริปเที่ยว", "🗺️", "trip|ทริป / การเดินทาง|How was your trip?|ทริปเป็นยังไงบ้าง", "tourist|นักท่องเที่ยว|Many tourists come here.|นักท่องเที่ยวมาที่นี่เยอะ", "guide|ไกด์|Our guide speaks English.|ไกด์ของเราพูดอังกฤษ", "visit|ไปเยี่ยม / ไปเที่ยว|I want to visit Japan.|ฉันอยากไปเที่ยวญี่ปุ่น"]
    ]
  },
  {
    id: "w7", title: "ช้อปปิ้งและเงิน", icon: "🛒", hue: 320, boss: { title: "บอสฉลามห้าง", icon: "🦈" },
    lessons: [
      ["ที่ร้านค้า", "🏪", "market|ตลาด|The market opens early.|ตลาดเปิดแต่เช้า", "mall|ห้างสรรพสินค้า|Let's go to the mall.|ไปห้างกัน", "cashier|พนักงานเก็บเงิน|Pay at the cashier.|จ่ายเงินที่แคชเชียร์", "customer|ลูกค้า|The customer is waiting.|ลูกค้ากำลังรอ"],
      ["ถามราคา", "💬", "how much|เท่าไหร่ (ราคา)|How much is this?|อันนี้เท่าไหร่", "cost|มีราคา / ค่าใช้จ่าย|How much does it cost?|ราคาเท่าไหร่", "sale|ลดราคา|Everything is on sale.|ทุกอย่างลดราคา", "free|ฟรี / ว่าง|The drink is free.|เครื่องดื่มฟรี"],
      ["เสื้อผ้า", "👕", "shirt|เสื้อ|This shirt is too small.|เสื้อตัวนี้เล็กไป", "pants|กางเกง|I need new pants.|ฉันต้องการกางเกงใหม่", "shoes|รองเท้า|These shoes are comfortable.|รองเท้าคู่นี้ใส่สบาย", "dress|ชุดเดรส|She bought a red dress.|เธอซื้อชุดเดรสสีแดง"],
      ["ลองและเลือกไซซ์", "🪞", "try on|ลองสวม|Can I try this on?|ขอลองได้ไหม", "fit|พอดีตัว|It fits well.|ใส่พอดี", "big|ใหญ่|It's too big.|มันใหญ่ไป", "small|เล็ก|Do you have a small size?|มีไซซ์เล็กไหม"],
      ["จ่ายเงิน", "💳", "pay|จ่าย|I'll pay by card.|ฉันจะจ่ายด้วยบัตร", "card|บัตร|Do you accept cards?|รับบัตรไหม", "coin|เหรียญ|I have some coins.|ฉันมีเหรียญอยู่บ้าง", "total|ยอดรวม|The total is 500 baht.|ยอดรวม 500 บาท"],
      ["คืนและเปลี่ยนของ", "🔄", "return|คืน (สินค้า) / กลับมา|I want to return this.|ฉันต้องการคืนสินค้านี้", "refund|เงินคืน|Can I get a refund?|ขอเงินคืนได้ไหม", "exchange|แลกเปลี่ยน|Can I exchange it?|เปลี่ยนได้ไหม", "damaged|ชำรุด / เสียหาย|The box is damaged.|กล่องเสียหาย"],
      ["ตัวเลขใหญ่", "🔢", "hundred|ร้อย|It costs one hundred baht.|ราคาหนึ่งร้อยบาท", "thousand|พัน|Two thousand people came.|มีคนมาสองพันคน", "half|ครึ่ง|Half price today!|วันนี้ลดครึ่งราคา", "double|สองเท่า|The price is double.|ราคาเป็นสองเท่า"],
      ["ช้อปออนไลน์", "📦", "online|ออนไลน์|I shop online.|ฉันช้อปออนไลน์", "delivery|การจัดส่ง|Delivery is free.|จัดส่งฟรี", "package|กล่องพัสดุ|My package arrived.|พัสดุของฉันมาถึงแล้ว", "cart|ตะกร้าสินค้า / รถเข็น|Add it to your cart.|ใส่ลงตะกร้า"],
      ["ของใช้ส่วนตัว", "🧴", "soap|สบู่|Buy some soap.|ซื้อสบู่", "shampoo|แชมพู|This shampoo smells good.|แชมพูนี้กลิ่นหอม", "toothbrush|แปรงสีฟัน|I need a new toothbrush.|ฉันต้องการแปรงสีฟันใหม่", "tissue|ทิชชู่|Do you have a tissue?|มีทิชชู่ไหม"],
      ["คุณภาพสินค้า", "✅", "quality|คุณภาพ|The quality is good.|คุณภาพดี", "brand|ยี่ห้อ / แบรนด์|What brand is it?|ยี่ห้ออะไร", "new|ใหม่|Is it new?|อันนี้ใหม่ไหม", "old|เก่า / แก่|This phone is old.|โทรศัพท์เครื่องนี้เก่า"],
      ["ตัดสินใจซื้อ", "🤔", "choose|เลือก|Choose one.|เลือกมาหนึ่งอัน", "decide|ตัดสินใจ|I can't decide.|ฉันตัดสินใจไม่ได้", "want|อยาก / ต้องการ|What do you want?|คุณอยากได้อะไร", "need|จำเป็นต้อง|I need help.|ฉันต้องการความช่วยเหลือ"]
    ]
  },
  {
    id: "w8", title: "บ้านและของใช้", icon: "🏠", hue: 45, boss: { title: "บอสบ้านรก", icon: "🧟" },
    lessons: [
      ["ห้องในบ้าน", "🛋️", "kitchen|ห้องครัว|Mom is in the kitchen.|แม่อยู่ในครัว", "bedroom|ห้องนอน|My bedroom is small.|ห้องนอนของฉันเล็ก", "bathroom|ห้องน้ำ (ในบ้าน)|Where is the bathroom?|ห้องน้ำอยู่ที่ไหน", "living room|ห้องนั่งเล่น|We watch TV in the living room.|เราดูทีวีในห้องนั่งเล่น"],
      ["เฟอร์นิเจอร์", "🪑", "chair|เก้าอี้|Sit on the chair.|นั่งบนเก้าอี้", "sofa|โซฟา|The cat sleeps on the sofa.|แมวนอนบนโซฟา", "desk|โต๊ะทำงาน|My desk is messy.|โต๊ะทำงานของฉันรก", "shelf|ชั้นวาง|Put the book on the shelf.|วางหนังสือบนชั้น"],
      ["ในครัว", "🍳", "fridge|ตู้เย็น|Put the milk in the fridge.|เอานมใส่ตู้เย็น", "stove|เตา|The stove is hot.|เตาร้อน", "pan|กระทะ|Heat the pan.|ตั้งกระทะให้ร้อน", "knife|มีด|Be careful with the knife.|ระวังมีดนะ"],
      ["งานบ้าน", "🧹", "sweep|กวาด|Sweep the floor.|กวาดพื้น", "dishes|จานชาม (ที่ต้องล้าง)|I'll wash the dishes.|ฉันจะล้างจานเอง", "trash|ขยะ|Take out the trash.|เอาขยะไปทิ้ง", "tidy|เป็นระเบียบ|Keep your room tidy.|จัดห้องให้เรียบร้อย"],
      ["ของใช้ในบ้าน", "🪞", "mirror|กระจกเงา|Look in the mirror.|ส่องกระจก", "clock|นาฬิกา (แขวน/ตั้งโต๊ะ)|The clock is slow.|นาฬิกาเดินช้า", "box|กล่อง|Put it in the box.|ใส่ไว้ในกล่อง", "bottle|ขวด|A bottle of water.|น้ำหนึ่งขวด"],
      ["นอกบ้าน", "🌱", "garden|สวน|We grow vegetables in the garden.|เราปลูกผักในสวน", "roof|หลังคา|The roof is leaking.|หลังคารั่ว", "wall|กำแพง / ผนัง|Hang it on the wall.|แขวนไว้บนผนัง", "yard|ลานบ้าน / สนามหญ้า|Kids play in the yard.|เด็กๆ เล่นในลานบ้าน"],
      ["สัตว์เลี้ยง", "🐶", "pet|สัตว์เลี้ยง|Do you have a pet?|คุณมีสัตว์เลี้ยงไหม", "dog|สุนัข / หมา|My dog is friendly.|หมาของฉันเป็นมิตร", "cat|แมว|The cat is sleeping.|แมวกำลังนอน", "feed|ให้อาหาร|Feed the fish.|ให้อาหารปลา"],
      ["ซ่อมแซม", "🔨", "fix|ซ่อม|Can you fix it?|คุณซ่อมได้ไหม", "tool|เครื่องมือ|I need a tool.|ฉันต้องการเครื่องมือ", "leak|รั่ว|The pipe is leaking.|ท่อรั่ว", "plug|ปลั๊ก|Plug it in.|เสียบปลั๊ก"],
      ["ไฟฟ้า", "💡", "electricity|ไฟฟ้า|The electricity is off.|ไฟดับ", "switch|สวิตช์|Where is the switch?|สวิตช์อยู่ไหน", "battery|แบตเตอรี่|The battery is low.|แบตเตอรี่ใกล้หมด", "charge|ชาร์จ|I need to charge my phone.|ฉันต้องชาร์จโทรศัพท์"],
      ["ตำแหน่ง 1", "📍", "inside|ข้างใน|It's inside the box.|มันอยู่ในกล่อง", "outside|ข้างนอก|Let's eat outside.|ไปกินข้างนอกกัน", "under|ข้างใต้|The cat is under the bed.|แมวอยู่ใต้เตียง", "between|ระหว่าง|The bank is between the shops.|ธนาคารอยู่ระหว่างร้านค้า"],
      ["ตำแหน่ง 2", "🧭", "behind|ข้างหลัง|He is behind you.|เขาอยู่ข้างหลังคุณ", "in front of|ข้างหน้า|Wait in front of the store.|รอหน้าร้าน", "next to|ข้างๆ|Sit next to me.|นั่งข้างฉันสิ", "above|ข้างบน / เหนือ|The light is above the table.|ไฟอยู่เหนือโต๊ะ"]
    ]
  },
  {
    id: "w9", title: "สุขภาพและโรงพยาบาล", icon: "🏥", hue: 355, boss: { title: "บอสไวรัส", icon: "🦠" },
    lessons: [
      ["อาการป่วย", "🤒", "fever|ไข้|I have a fever.|ฉันมีไข้", "cough|ไอ|My cough is bad.|ฉันไอหนัก", "headache|อาการปวดหัว|I have a headache.|ฉันปวดหัว", "sore throat|เจ็บคอ|I have a sore throat.|ฉันเจ็บคอ"],
      ["อาการป่วย 2", "🤧", "stomachache|ปวดท้อง|I have a stomachache.|ฉันปวดท้อง", "dizzy|เวียนหัว|I feel dizzy.|ฉันรู้สึกเวียนหัว", "allergy|อาการแพ้|I have a food allergy.|ฉันแพ้อาหาร", "hurt|เจ็บ|My leg hurts.|ขาฉันเจ็บ"],
      ["ร่างกาย", "🦵", "leg|ขา|I broke my leg.|ขาฉันหัก", "arm|แขน|My arm is tired.|แขนฉันล้า", "back|หลัง (ร่างกาย)|My back hurts.|หลังฉันเจ็บ", "stomach|ท้อง / กระเพาะ|My stomach is full.|ท้องฉันอิ่ม"],
      ["ใบหน้า", "👄", "mouth|ปาก|Open your mouth.|อ้าปาก", "nose|จมูก|My nose is runny.|น้ำมูกไหล", "ear|หู|My ear hurts.|ฉันเจ็บหู", "tooth|ฟัน|I have a bad tooth.|ฉันปวดฟัน"],
      ["ที่โรงพยาบาล", "🏨", "nurse|พยาบาล|The nurse is kind.|พยาบาลใจดี", "appointment|การนัดหมาย|I have an appointment at two.|ฉันมีนัดตอนบ่ายสอง", "emergency|เหตุฉุกเฉิน|This is an emergency!|นี่เป็นเหตุฉุกเฉิน", "ambulance|รถพยาบาล|Call an ambulance!|เรียกรถพยาบาล"],
      ["การรักษา", "💊", "pill|ยาเม็ด|Take one pill a day.|กินยาวันละหนึ่งเม็ด", "injection|การฉีดยา|I'm scared of injections.|ฉันกลัวการฉีดยา", "pharmacy|ร้านขายยา|Where is the pharmacy?|ร้านขายยาอยู่ไหน", "prescription|ใบสั่งยา|You need a prescription.|คุณต้องมีใบสั่งยา"],
      ["คำแนะนำหมอ", "🩺", "exercise|ออกกำลังกาย|Exercise every day.|ออกกำลังกายทุกวัน", "healthy|ดีต่อสุขภาพ|Eat healthy food.|กินอาหารที่ดีต่อสุขภาพ", "weight|น้ำหนัก|I want to lose weight.|ฉันอยากลดน้ำหนัก", "diet|การควบคุมอาหาร|I'm on a diet.|ฉันกำลังคุมอาหาร"],
      ["บาดเจ็บ", "🩹", "cut|บาด / ตัด|I cut my finger.|ฉันทำนิ้วบาด", "blood|เลือด|There is blood on your shirt.|มีเลือดบนเสื้อคุณ", "bandage|ผ้าพันแผล|Put on a bandage.|พันผ้าพันแผล", "burn|ไหม้ / ลวก|I burned my hand.|มือฉันโดนลวก"],
      ["รู้สึกทางกาย", "😴", "sleepy|ง่วงนอน|I feel sleepy.|ฉันรู้สึกง่วง", "weak|อ่อนแรง|I feel weak.|ฉันรู้สึกอ่อนแรง", "strong|แข็งแรง|He is very strong.|เขาแข็งแรงมาก", "better|ดีขึ้น|I feel better now.|ตอนนี้ฉันรู้สึกดีขึ้นแล้ว"],
      ["ร่างกาย 2", "✋", "finger|นิ้วมือ|I hurt my finger.|ฉันเจ็บนิ้ว", "foot|เท้า|My foot is swollen.|เท้าฉันบวม", "skin|ผิวหนัง|My skin is dry.|ผิวฉันแห้ง", "heart|หัวใจ|My heart is beating fast.|หัวใจฉันเต้นเร็ว"],
      ["ประกันและใบรับรอง", "📄", "insurance|ประกัน|Do you have health insurance?|คุณมีประกันสุขภาพไหม", "medical certificate|ใบรับรองแพทย์|I need a medical certificate.|ฉันต้องการใบรับรองแพทย์", "checkup|การตรวจสุขภาพ|I have a checkup today.|วันนี้ฉันตรวจสุขภาพ", "recover|หายป่วย / ฟื้นตัว|I hope you recover soon.|หวังว่าคุณจะหายไวๆ"]
    ]
  }
);
