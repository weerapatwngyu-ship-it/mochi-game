// Content pack: English for Thai speakers.
// To add a language, copy this file, change the fields, and add a <script> tag in index.html.
// Structure: worlds -> stages -> words. Each world ends with an automatic boss stage (mixed test of the whole world).
// Word fields: w = word, m = meaning (Thai), ex = example sentence, exm = example meaning.
window.PACKS = window.PACKS || {};
window.PACKS["en-th"] = {
  id: "en-th",
  name: "อังกฤษ",
  learnLang: "en-US",       // used for text-to-speech
  nativeName: "ไทย",
  worlds: [
    {
      id: "w1", title: "หมู่บ้านพื้นฐาน", icon: "🏡", theme: "meadow", tutorial: true,
      boss: { title: "บอสหมู่บ้าน", icon: "🐲" },
      stages: [
        { id: "s1", title: "ทักทาย", icon: "👋", words: [
          { w: "hello", m: "สวัสดี", ex: "Hello, my name is Ann.", exm: "สวัสดี ฉันชื่อแอน" },
          { w: "goodbye", m: "ลาก่อน", ex: "Goodbye, see you tomorrow.", exm: "ลาก่อน แล้วพบกันพรุ่งนี้" },
          { w: "please", m: "กรุณา / ได้โปรด", ex: "Water, please.", exm: "ขอน้ำหน่อยครับ/ค่ะ" },
          { w: "thank you", m: "ขอบคุณ", ex: "Thank you for your help.", exm: "ขอบคุณที่ช่วย" },
          { w: "sorry", m: "ขอโทษ", ex: "Sorry, I am late.", exm: "ขอโทษ ฉันมาสาย" },
          { w: "name", m: "ชื่อ", ex: "What is your name?", exm: "คุณชื่ออะไร" },
          { w: "friend", m: "เพื่อน", ex: "He is my friend.", exm: "เขาเป็นเพื่อนของฉัน" },
          { w: "morning", m: "ตอนเช้า", ex: "Good morning!", exm: "อรุณสวัสดิ์" },
          { w: "night", m: "กลางคืน", ex: "Good night, sleep well.", exm: "ราตรีสวัสดิ์ หลับฝันดี" },
          { w: "welcome", m: "ยินดีต้อนรับ", ex: "Welcome to Thailand!", exm: "ยินดีต้อนรับสู่ประเทศไทย" }
        ]},
        { id: "s2", title: "อาหาร", icon: "🍜", words: [
          { w: "rice", m: "ข้าว", ex: "I eat rice every day.", exm: "ฉันกินข้าวทุกวัน" },
          { w: "water", m: "น้ำ", ex: "Can I have some water?", exm: "ขอน้ำหน่อยได้ไหม" },
          { w: "chicken", m: "ไก่", ex: "I like fried chicken.", exm: "ฉันชอบไก่ทอด" },
          { w: "egg", m: "ไข่", ex: "She cooks an egg.", exm: "เธอทำไข่" },
          { w: "fish", m: "ปลา", ex: "This fish is fresh.", exm: "ปลานี้สด" },
          { w: "spicy", m: "เผ็ด", ex: "This soup is very spicy.", exm: "ซุปนี้เผ็ดมาก" },
          { w: "sweet", m: "หวาน", ex: "The mango is sweet.", exm: "มะม่วงหวาน" },
          { w: "hungry", m: "หิว", ex: "I am hungry.", exm: "ฉันหิว" },
          { w: "menu", m: "เมนู / รายการอาหาร", ex: "Can I see the menu?", exm: "ขอดูเมนูได้ไหม" },
          { w: "bill", m: "ใบเสร็จ / เช็กบิล", ex: "Can I have the bill, please?", exm: "เช็กบิลด้วยครับ/ค่ะ" }
        ]},
        { id: "s3", title: "เดินทาง", icon: "✈️", words: [
          { w: "airport", m: "สนามบิน", ex: "The airport is far.", exm: "สนามบินอยู่ไกล" },
          { w: "ticket", m: "ตั๋ว", ex: "I need a train ticket.", exm: "ฉันต้องการตั๋วรถไฟ" },
          { w: "hotel", m: "โรงแรม", ex: "Our hotel is near the sea.", exm: "โรงแรมของเราอยู่ใกล้ทะเล" },
          { w: "left", m: "ซ้าย", ex: "Turn left here.", exm: "เลี้ยวซ้ายตรงนี้" },
          { w: "right", m: "ขวา", ex: "The bank is on the right.", exm: "ธนาคารอยู่ทางขวา" },
          { w: "map", m: "แผนที่", ex: "Look at the map.", exm: "ดูแผนที่สิ" },
          { w: "bus", m: "รถเมล์ / รถบัส", ex: "The bus is late.", exm: "รถเมล์มาสาย" },
          { w: "station", m: "สถานี", ex: "Where is the station?", exm: "สถานีอยู่ที่ไหน" },
          { w: "passport", m: "หนังสือเดินทาง", ex: "Show me your passport.", exm: "ขอดูหนังสือเดินทางของคุณ" },
          { w: "near", m: "ใกล้", ex: "The shop is near my house.", exm: "ร้านอยู่ใกล้บ้านฉัน" }
        ]},
        { id: "s4", title: "ชีวิตประจำวัน", icon: "🏠", words: [
          { w: "wake up", m: "ตื่นนอน", ex: "I wake up at six.", exm: "ฉันตื่นนอนตอนหกโมง" },
          { w: "work", m: "ทำงาน", ex: "My father works in a bank.", exm: "พ่อของฉันทำงานที่ธนาคาร" },
          { w: "study", m: "เรียน", ex: "We study English.", exm: "พวกเราเรียนภาษาอังกฤษ" },
          { w: "read", m: "อ่าน", ex: "She reads a book.", exm: "เธออ่านหนังสือ" },
          { w: "write", m: "เขียน", ex: "Write your name here.", exm: "เขียนชื่อของคุณตรงนี้" },
          { w: "buy", m: "ซื้อ", ex: "I want to buy a shirt.", exm: "ฉันอยากซื้อเสื้อ" },
          { w: "sleep", m: "นอนหลับ", ex: "The baby is sleeping.", exm: "เด็กทารกกำลังนอนหลับ" },
          { w: "cook", m: "ทำอาหาร", ex: "My mother cooks dinner.", exm: "แม่ของฉันทำอาหารเย็น" },
          { w: "wash", m: "ล้าง / ซัก", ex: "Wash your hands.", exm: "ล้างมือของคุณ" },
          { w: "walk", m: "เดิน", ex: "I walk to school.", exm: "ฉันเดินไปโรงเรียน" }
        ]},
        { id: "s5", title: "ความรู้สึก", icon: "😊", words: [
          { w: "happy", m: "มีความสุข", ex: "I am happy today.", exm: "วันนี้ฉันมีความสุข" },
          { w: "sad", m: "เศร้า", ex: "Why are you sad?", exm: "ทำไมคุณเศร้า" },
          { w: "tired", m: "เหนื่อย", ex: "I am tired after work.", exm: "ฉันเหนื่อยหลังเลิกงาน" },
          { w: "angry", m: "โกรธ", ex: "Don't be angry.", exm: "อย่าโกรธนะ" },
          { w: "scared", m: "กลัว", ex: "The cat is scared.", exm: "แมวกลัว" },
          { w: "excited", m: "ตื่นเต้น", ex: "We are excited about the trip.", exm: "พวกเราตื่นเต้นกับการเดินทาง" },
          { w: "bored", m: "เบื่อ", ex: "I am bored at home.", exm: "ฉันเบื่ออยู่บ้าน" },
          { w: "busy", m: "ยุ่ง", ex: "She is busy now.", exm: "ตอนนี้เธอยุ่ง" },
          { w: "sick", m: "ป่วย", ex: "He is sick today.", exm: "วันนี้เขาป่วย" },
          { w: "proud", m: "ภูมิใจ", ex: "I am proud of you.", exm: "ฉันภูมิใจในตัวคุณ" }
        ]}
      ]
    },
    {
      id: "w2", title: "เมืองคึกคัก", icon: "🏙️", theme: "city", tutorial: true,
      boss: { title: "บอสเมือง", icon: "🤖" },
      stages: [
        { id: "s6", title: "ช้อปปิ้ง", icon: "🛍️", words: [
          { w: "shop", m: "ร้านค้า", ex: "The shop opens at nine.", exm: "ร้านเปิดตอนเก้าโมง" },
          { w: "price", m: "ราคา", ex: "What is the price?", exm: "ราคาเท่าไหร่" },
          { w: "cheap", m: "ถูก (ราคา)", ex: "This bag is cheap.", exm: "กระเป๋าใบนี้ราคาถูก" },
          { w: "expensive", m: "แพง", ex: "The watch is too expensive.", exm: "นาฬิกาแพงเกินไป" },
          { w: "money", m: "เงิน", ex: "I don't have much money.", exm: "ฉันมีเงินไม่มาก" },
          { w: "size", m: "ขนาด / ไซซ์", ex: "Do you have a bigger size?", exm: "มีไซซ์ใหญ่กว่านี้ไหม" },
          { w: "color", m: "สี", ex: "I like this color.", exm: "ฉันชอบสีนี้" },
          { w: "discount", m: "ส่วนลด", ex: "Is there a discount?", exm: "มีส่วนลดไหม" }
        ]},
        { id: "s7", title: "ร่างกายและสุขภาพ", icon: "🩺", words: [
          { w: "head", m: "หัว / ศีรษะ", ex: "My head hurts.", exm: "ฉันปวดหัว" },
          { w: "hand", m: "มือ", ex: "Raise your hand.", exm: "ยกมือขึ้น" },
          { w: "eye", m: "ตา", ex: "Close your eyes.", exm: "หลับตา" },
          { w: "doctor", m: "หมอ", ex: "You should see a doctor.", exm: "คุณควรไปหาหมอ" },
          { w: "medicine", m: "ยา", ex: "Take this medicine after meals.", exm: "กินยานี้หลังอาหาร" },
          { w: "pain", m: "ความเจ็บปวด", ex: "I have pain in my back.", exm: "ฉันปวดหลัง" },
          { w: "hospital", m: "โรงพยาบาล", ex: "The hospital is open all night.", exm: "โรงพยาบาลเปิดทั้งคืน" },
          { w: "rest", m: "พักผ่อน", ex: "You need to rest.", exm: "คุณต้องพักผ่อน" }
        ]},
        { id: "s8", title: "เวลา", icon: "⏰", words: [
          { w: "today", m: "วันนี้", ex: "Today is Monday.", exm: "วันนี้วันจันทร์" },
          { w: "tomorrow", m: "พรุ่งนี้", ex: "See you tomorrow.", exm: "พบกันพรุ่งนี้" },
          { w: "yesterday", m: "เมื่อวาน", ex: "I was busy yesterday.", exm: "เมื่อวานฉันยุ่ง" },
          { w: "week", m: "สัปดาห์", ex: "I work five days a week.", exm: "ฉันทำงานสัปดาห์ละห้าวัน" },
          { w: "month", m: "เดือน", ex: "My birthday is next month.", exm: "วันเกิดฉันคือเดือนหน้า" },
          { w: "early", m: "เช้า / เร็ว (เวลา)", ex: "Please come early.", exm: "กรุณามาแต่เช้า" },
          { w: "late", m: "สาย / ช้า", ex: "Don't be late.", exm: "อย่ามาสายนะ" },
          { w: "hour", m: "ชั่วโมง", ex: "The movie is two hours long.", exm: "หนังยาวสองชั่วโมง" }
        ]},
        { id: "s9", title: "ครอบครัว", icon: "👨‍👩‍👧", words: [
          { w: "mother", m: "แม่", ex: "My mother is a teacher.", exm: "แม่ของฉันเป็นครู" },
          { w: "father", m: "พ่อ", ex: "My father likes football.", exm: "พ่อของฉันชอบฟุตบอล" },
          { w: "brother", m: "พี่ชาย / น้องชาย", ex: "My brother is ten years old.", exm: "น้องชายฉันอายุสิบขวบ" },
          { w: "sister", m: "พี่สาว / น้องสาว", ex: "My sister lives in Bangkok.", exm: "พี่สาวฉันอยู่กรุงเทพฯ" },
          { w: "family", m: "ครอบครัว", ex: "I love my family.", exm: "ฉันรักครอบครัวของฉัน" },
          { w: "baby", m: "ทารก / เด็กเล็ก", ex: "The baby is laughing.", exm: "เด็กทารกกำลังหัวเราะ" },
          { w: "parents", m: "พ่อแม่", ex: "My parents live in Chiang Mai.", exm: "พ่อแม่ฉันอยู่เชียงใหม่" },
          { w: "grandmother", m: "ยาย / ย่า", ex: "My grandmother cooks well.", exm: "ยายของฉันทำอาหารเก่ง" }
        ]},
        { id: "s10", title: "อากาศ", icon: "🌦️", words: [
          { w: "hot", m: "ร้อน", ex: "It is very hot today.", exm: "วันนี้ร้อนมาก" },
          { w: "cold", m: "หนาว / เย็น", ex: "The water is cold.", exm: "น้ำเย็น" },
          { w: "rain", m: "ฝน", ex: "It will rain this afternoon.", exm: "บ่ายนี้ฝนจะตก" },
          { w: "sun", m: "ดวงอาทิตย์ / แดด", ex: "The sun is strong.", exm: "แดดแรง" },
          { w: "wind", m: "ลม", ex: "The wind is cool.", exm: "ลมเย็นสบาย" },
          { w: "cloud", m: "เมฆ", ex: "Look at that big cloud.", exm: "ดูเมฆก้อนใหญ่นั่นสิ" },
          { w: "weather", m: "สภาพอากาศ", ex: "How is the weather?", exm: "อากาศเป็นอย่างไรบ้าง" },
          { w: "umbrella", m: "ร่ม", ex: "Take an umbrella with you.", exm: "เอาร่มไปด้วย" }
        ]}
      ]
    },
    {
      id: "w3", title: "โลกกว้าง", icon: "🌏", theme: "ocean", tutorial: true,
      boss: { title: "บอสโลกกว้าง", icon: "🐙" },
      stages: [
        { id: "s11", title: "ที่ทำงาน", icon: "💼", words: [
          { w: "office", m: "สำนักงาน / ออฟฟิศ", ex: "The office is on the third floor.", exm: "ออฟฟิศอยู่ชั้นสาม" },
          { w: "meeting", m: "การประชุม", ex: "The meeting starts at ten.", exm: "การประชุมเริ่มสิบโมง" },
          { w: "email", m: "อีเมล", ex: "Please send me an email.", exm: "กรุณาส่งอีเมลมาให้ฉัน" },
          { w: "boss", m: "หัวหน้า / เจ้านาย", ex: "My boss is kind.", exm: "หัวหน้าของฉันใจดี" },
          { w: "job", m: "งาน / อาชีพ", ex: "I like my new job.", exm: "ฉันชอบงานใหม่" },
          { w: "salary", m: "เงินเดือน", ex: "The salary is good.", exm: "เงินเดือนดี" },
          { w: "team", m: "ทีม", ex: "Our team works hard.", exm: "ทีมของเราทำงานหนัก" },
          { w: "deadline", m: "กำหนดส่ง", ex: "The deadline is Friday.", exm: "กำหนดส่งคือวันศุกร์" }
        ]},
        { id: "s12", title: "โรงเรียน", icon: "🏫", words: [
          { w: "teacher", m: "ครู", ex: "The teacher is very funny.", exm: "ครูตลกมาก" },
          { w: "student", m: "นักเรียน", ex: "There are thirty students.", exm: "มีนักเรียนสามสิบคน" },
          { w: "homework", m: "การบ้าน", ex: "Did you do your homework?", exm: "ทำการบ้านหรือยัง" },
          { w: "exam", m: "การสอบ", ex: "The exam is next week.", exm: "สอบสัปดาห์หน้า" },
          { w: "class", m: "ชั้นเรียน / คาบเรียน", ex: "The class starts at eight.", exm: "เริ่มเรียนแปดโมง" },
          { w: "library", m: "ห้องสมุด", ex: "Let's study in the library.", exm: "ไปอ่านหนังสือที่ห้องสมุดกัน" },
          { w: "question", m: "คำถาม", ex: "Can I ask a question?", exm: "ขอถามคำถามได้ไหม" },
          { w: "answer", m: "คำตอบ", ex: "I know the answer.", exm: "ฉันรู้คำตอบ" }
        ]},
        { id: "s13", title: "ธรรมชาติ", icon: "🏞️", words: [
          { w: "mountain", m: "ภูเขา", ex: "We climbed the mountain.", exm: "พวกเราปีนภูเขา" },
          { w: "river", m: "แม่น้ำ", ex: "The river is long.", exm: "แม่น้ำยาว" },
          { w: "tree", m: "ต้นไม้", ex: "There is a big tree in the garden.", exm: "มีต้นไม้ใหญ่ในสวน" },
          { w: "flower", m: "ดอกไม้", ex: "This flower smells nice.", exm: "ดอกไม้นี้หอม" },
          { w: "sea", m: "ทะเล", ex: "The sea is blue.", exm: "ทะเลสีฟ้า" },
          { w: "island", m: "เกาะ", ex: "Thailand has many islands.", exm: "ประเทศไทยมีเกาะมากมาย" },
          { w: "forest", m: "ป่า", ex: "Many animals live in the forest.", exm: "สัตว์หลายชนิดอาศัยอยู่ในป่า" },
          { w: "beach", m: "ชายหาด", ex: "Let's go to the beach.", exm: "ไปชายหาดกันเถอะ" }
        ]},
        { id: "s14", title: "งานอดิเรก", icon: "🎮", words: [
          { w: "music", m: "ดนตรี / เพลง", ex: "I listen to music every day.", exm: "ฉันฟังเพลงทุกวัน" },
          { w: "movie", m: "ภาพยนตร์ / หนัง", ex: "Let's watch a movie.", exm: "ไปดูหนังกัน" },
          { w: "game", m: "เกม", ex: "This game is fun.", exm: "เกมนี้สนุก" },
          { w: "sport", m: "กีฬา", ex: "What sport do you like?", exm: "คุณชอบกีฬาอะไร" },
          { w: "dance", m: "เต้น", ex: "She can dance very well.", exm: "เธอเต้นเก่งมาก" },
          { w: "sing", m: "ร้องเพลง", ex: "Can you sing this song?", exm: "คุณร้องเพลงนี้ได้ไหม" },
          { w: "draw", m: "วาดรูป", ex: "He likes to draw cats.", exm: "เขาชอบวาดรูปแมว" },
          { w: "travel", m: "ท่องเที่ยว / เดินทาง", ex: "I want to travel to Japan.", exm: "ฉันอยากไปเที่ยวญี่ปุ่น" }
        ]},
        { id: "s15", title: "สนทนาคล่อง", icon: "💬", words: [
          { w: "agree", m: "เห็นด้วย", ex: "I agree with you.", exm: "ฉันเห็นด้วยกับคุณ" },
          { w: "maybe", m: "อาจจะ", ex: "Maybe it will rain.", exm: "ฝนอาจจะตก" },
          { w: "of course", m: "แน่นอน", ex: "Of course, I can help.", exm: "แน่นอน ฉันช่วยได้" },
          { w: "really", m: "จริงเหรอ / จริง ๆ", ex: "Really? That's great!", exm: "จริงเหรอ เยี่ยมเลย" },
          { w: "exactly", m: "ใช่เลย / ถูกต้อง", ex: "Exactly, that's the answer.", exm: "ใช่เลย นั่นคือคำตอบ" },
          { w: "no problem", m: "ไม่มีปัญหา", ex: "No problem, I can wait.", exm: "ไม่มีปัญหา ฉันรอได้" },
          { w: "see you", m: "แล้วเจอกัน", ex: "See you next week!", exm: "แล้วเจอกันสัปดาห์หน้า" },
          { w: "excuse me", m: "ขอโทษนะ (เรียกความสนใจ)", ex: "Excuse me, where is the toilet?", exm: "ขอโทษนะ ห้องน้ำอยู่ที่ไหน" }
        ]}
      ]
    }
  ]
};
