/*
 * Sample Book Catalog (Stage 1 Preview)
 * ------------------------------------
 * All 15 books, authors, descriptions, sample pages, prices, and seller names
 * (except Book #1, Akash Prabhu) are completely invented for this preview.
 * No real titles, authors, covers, or copied text are used.
 */

const STORE_CATEGORIES = [
  {
    id: "Fiction",
    label: "Fiction",
    subtitle: "Coastal letters, river tales & novels",
    accent: "#B84A27",
    bg: "#FBF1EC",
    countLabel: "Stories to get lost in",
    icon: "book"
  },
  {
    id: "Business/Money",
    label: "Business/Money",
    subtitle: "Simple rupee habits & small shops",
    accent: "#1B5E4A",
    bg: "#EDF5F1",
    countLabel: "Practical money wisdom",
    icon: "rupee"
  },
  {
    id: "Self-Help",
    label: "Self-Help",
    subtitle: "Calm mornings & steady finishing",
    accent: "#8A5A19",
    bg: "#FBF5E8",
    countLabel: "Everyday clarity",
    icon: "sun"
  },
  {
    id: "Children's books",
    label: "Children's books",
    subtitle: "Playful clouds, orchards & wonder",
    accent: "#2A5B84",
    bg: "#EEF4F9",
    countLabel: "Illustrated reads for kids",
    icon: "spark"
  },
  {
    id: "Regional language books",
    label: "Regional language books",
    subtitle: "Hindi, Assamese & bilingual editions",
    accent: "#7A3448",
    bg: "#F8EFF2",
    countLabel: "Voices from across India",
    icon: "globe"
  }
];

const STORE_BOOKS = [
  {
    id: "b01",
    title: "Monsoon Letters from Mylapore",
    author: "Kavya Sundaram",
    category: "Fiction",
    shelf: "trending",
    cover: "assets/covers/b01.jpg",
    mrp: 499,
    price: 299,
    discountPercent: 40,
    pages: 248,
    format: "ePub / PDF",
    language: "English",
    seller: {
      name: "Akash Prabhu",
      sellerId: "AKASH-001",
      city: "Chennai, Tamil Nadu",
      isNew: true,
      badge: "New seller",
      rating: null,
      ratingCount: 0
    },
    description:
      "When an architect inherits a sunlit tiled house near the coast of Mylapore, she finds seven unopened envelopes tucked behind a wooden archway. Tied with faded twine and scented faintly of jasmine, each letter traces a forgotten monsoon friendship across thirty years. Warm, tender, and deeply evocative of South Indian evenings, this debut novel asks what we keep when the rain finally stops.",
    samplePages: [
      {
        heading: "Sample Page 1 — The Brass Tiffin & the Arch",
        body: [
          "The first shower of July arrived without asking permission. One moment the terracotta courtyard was bright enough to make me squint; the next, dark coins of rain dotted every tile, rising with that unmistakable smell of wet earth and warm brick.",
          "I sat on the low wooden ledge beneath the carved arch with a brass tiffin box resting beside my knee. My grandmother had insisted the latch still worked if you pushed slightly to the left, and she was right. Inside lay no sweets or savouries—only a neat bundle of cream envelopes held together with cotton twine.",
          "None of them had been opened. Across the top envelope, written in steady blue ink that had softened at the edges, was a single line: Wait until the sea sounds louder than the street."
        ]
      },
      {
        heading: "Sample Page 2 — Ink on Salt Air",
        body: [
          "The morning after the storm, I carried the bundle to the front veranda. A thin breeze drifted down the lane, turning the banana leaves lazily against the compound wall. Somewhere past the gate, the cycle bell of the morning milkman rang twice and faded.",
          "I untied the knot slowly so the twine would not snap. Seven envelopes, numbered softly in pencil in the lower corners. The earliest postmark belonged to a quiet October more than three decades ago, stamped in round purple ink that read Mylapore, Afternoon.",
          "Whoever had written these words clearly believed in taking their time. Even the paper felt heavier than anything I had held in years—softly textured, patient, built to survive a few dozen monsoons."
        ]
      },
      {
        heading: "Sample Page 3 — Notes for an Unhurried Afternoon",
        body: [
          "\"If you are reading this at the window,\" the first letter began, \"please check whether the rain still collects in the third tile near the pillar. We used to float paper boats there whenever power went out before dusk.\"",
          "I looked down without meaning to. Sure enough, the third terracotta square held a shallow mirror of sky, tiny ripples shivering every time a drop fell from the eaves above.",
          "A slow smile tugged at my mouth. For the first time since moving to this house, the silence did not feel empty. It felt like someone had left the porch lamp switched on just so I would find the doorway easily."
        ]
      }
    ]
  },
  {
    id: "b02",
    title: "The Rupee Notebook",
    author: "Rohan Kulkarni",
    category: "Business/Money",
    shelf: "trending",
    cover: "assets/covers/b02.jpg",
    mrp: 599,
    price: 359,
    discountPercent: 40,
    pages: 212,
    format: "PDF",
    language: "English",
    seller: {
      name: "Deccan Desk Press",
      sellerId: "AKASH-001",
      city: "Pune, Maharashtra",
      isNew: false,
      badge: null,
      rating: 4.7,
      ratingCount: 142
    },
    description:
      "You do not need complicated spreadsheets to feel calm about your salary. The Rupee Notebook introduces a plain, pen-and-paper rhythm designed for Indian households—tracking weekly spends, building a steady rainy-day cushion, and planning small goals without guilt. Clear checklists and real-feeling practice worksheets make it an easy weekend read.",
    samplePages: [
      {
        heading: "Sample Page 1 — Why Most Budgets Quit in Week Two",
        body: [
          "Most people do not abandon a budget because they dislike saving. They abandon it because the notebook feels like an exam they keep failing. Every unexpected vegetable bill or festival gift looks like a red mark.",
          "This book suggests a gentler rule: give your money three clear shelves instead of thirty tiny rules. One shelf keeps your home running, one shelf waits patiently for surprises, and one shelf pays for the future you actually want to live in.",
          "When your rules fit on a single postcard, you do not need willpower at nine o'clock at night to remember what goes where."
        ]
      },
      {
        heading: "Sample Page 2 — The Sunday Ten-Minute Check",
        body: [
          "Pick one quiet moment every Sunday—perhaps while tea cools beside the window. Open your notebook and write down just three numbers: what came in, what left your main account, and what stayed untouched in your cushion.",
          "Notice that you are not writing a diary of regret. You are simply noticing the weather. If groceries rose slightly this week, you note it and move on. Calm awareness outperforms strict scolding every single time.",
          "After four Sundays, patterns jump off the page on their own. You start spotting the small subscriptions and rushed orders you never truly enjoyed."
        ]
      },
      {
        heading: "Sample Page 3 — Your First Small Cushion",
        body: [
          "Start smaller than feels impressive. Put aside a modest fixed amount on the morning your income arrives, before daily errands begin competing for your attention.",
          "Think of that first cushion not as a lifetime fortune, but as a shock absorber for ordinary bumps—a scooter repair, a sudden clinic visit, or a train ticket home on short notice.",
          "Peace of mind grows faster when you protect yourself from small panics first."
        ]
      }
    ]
  },
  {
    id: "b03",
    title: "Quiet Mornings, Clear Mind",
    author: "Meera Deshmukh",
    category: "Self-Help",
    shelf: "trending",
    cover: "assets/covers/b03.jpg",
    mrp: 399,
    price: 259,
    discountPercent: 35,
    pages: 196,
    format: "ePub",
    language: "English",
    seller: {
      name: "Banyan Leaf Books",
      sellerId: "AKASH-001",
      city: "Bengaluru, Karnataka",
      isNew: false,
      badge: null,
      rating: 4.8,
      ratingCount: 216
    },
    description:
      "Tired of waking up straight into buzzing notifications and rushed to-do lists? Quiet Mornings, Clear Mind offers twenty-one gentle morning experiments—from fifteen-minute screen-free walks to single-page journaling—that help you start the day feeling grounded instead of behind. Short chapters, warm tone, zero preachy advice.",
    samplePages: [
      {
        heading: "Sample Page 1 — Borrow Fifteen Minutes",
        body: [
          "You do not have to wake up at dawn to own a peaceful morning. Start by borrowing just fifteen unhurried minutes before your inbox claims the steering wheel.",
          "Leave your phone charging away from the bed—perhaps on a shelf near the doorway. Notice how the room feels when the very first light you see comes from a window instead of a glowing screen.",
          "Make a warm drink, sit near a patch of daylight, and let your thoughts stretch before you ask them to solve anything."
        ]
      },
      {
        heading: "Sample Page 2 — One Anchor Instead of Ten Tasks",
        body: [
          "Long task lists trick us into feeling busy before breakfast. Instead, write down a single anchor for the day: the one meaningful step that, if completed, would make evening feel satisfying.",
          "Everything else becomes a bonus. Strangely, when pressure softens, most people finish far more than when they stare at fourteen urgent boxes.",
          "Clarity is kinder than urgency—and almost always faster."
        ]
      },
      {
        heading: "Sample Page 3 — Notice the Ordinary",
        body: [
          "A calm mind is not built on mountain retreats alone; it is trained while listening to the kettle whistle, folding a cotton curtain, or watering a balcony fern.",
          "Pick one tiny morning chore and do it at half speed today. Feel the warmth of the mug, watch the shadow move slowly across the wall, and exhale longer than you inhale.",
          "Five minutes of genuine attention can reset an entire crowded week."
        ]
      }
    ]
  },
  {
    id: "b04",
    title: "The Lantern Maker of Hooghly",
    author: "Anirban Sengupta",
    category: "Fiction",
    shelf: "bestsellers",
    cover: "assets/covers/b04.jpg",
    mrp: 549,
    price: 329,
    discountPercent: 40,
    pages: 310,
    format: "ePub / PDF",
    language: "English",
    seller: {
      name: "Riverbend Readers",
      sellerId: "AKASH-001",
      city: "Kolkata, West Bengal",
      isNew: false,
      badge: null,
      rating: 4.9,
      ratingCount: 318
    },
    description:
      "Every autumn along a foggy riverbank, old craftsman Bimal folds translucent paper lanterns that refuse to blow out in the river wind. When a curious young apprentice asks where the secret parchment comes from, she uncovers a glowing mystery linking river boatmen, lost maps, and a promise made beneath the bridge.",
    samplePages: [
      {
        heading: "Sample Page 1 — Fog Over the Mooring Post",
        body: [
          "By five in the evening, the wide river had already turned the colour of slate. Boats slipped back toward the wooden posts one by one, their masts disappearing into a silver haze that smelled faintly of damp bamboo and woodsmoke.",
          "Only Bimal's small wooden lantern still pulsed near the water's edge. It sat low on the bow of a weathered rowboat, casting soft amber ripples that seemed to steady the dark tide around it.",
          "\"Watch the crease,\" the old man murmured without turning his head. \"If you rush the fold, the wind finds a doorway.\""
        ]
      },
      {
        heading: "Sample Page 2 — Paper That Remembers Light",
        body: [
          "On the long teak workbench stood jars of rice paste, strips of shaved cane, and rolled sheets of cream paper so thin you could read a shadow through them.",
          "Bimal pressed each seam with the smooth back of a brass spoon. He claimed ordinary glue made a lantern heavy, while patient folding taught the flame how to breathe.",
          "When he lifted the finished frame toward the twilight air, thirty neighbouring lanterns floated silently downstream like golden stars escaping the sky."
        ]
      },
      {
        heading: "Sample Page 3 — The Unlisted Bridge",
        body: [
          "Beneath the lantern workshop floor lay a tin box containing three hand-drawn river charts. None of them matched the modern map hanging beside the ferry ticket booth.",
          "Near the bend where tall reeds grew thick, someone had sketched a tiny bridge in crimson pencil and written a single date inside the arch.",
          "Before sunrise, the apprentice decided she would borrow the lightest skiff and row upstream to see what remained beneath the mist."
        ]
      }
    ]
  },
  {
    id: "b05",
    title: "Small Shop, Steady Profit",
    author: "Nisha Agarwal",
    category: "Business/Money",
    shelf: "bestsellers",
    cover: "assets/covers/b05.jpg",
    mrp: 449,
    price: 314,
    discountPercent: 30,
    pages: 234,
    format: "PDF",
    language: "English",
    seller: {
      name: "Pink City Publishers",
      sellerId: "AKASH-001",
      city: "Jaipur, Rajasthan",
      isNew: false,
      badge: null,
      rating: 4.6,
      ratingCount: 184
    },
    description:
      "A down-to-earth handbook for first-time shopkeepers, home bakers, and independent online sellers across India. Learn how to price products fairly, keep stock moving without tying up cash, write honest product notes, and turn a first buyer into a loyal regular—explained in plain everyday English.",
    samplePages: [
      {
        heading: "Sample Page 1 — Know What Truly Stays With You",
        body: [
          "A busy counter can look exciting while quietly draining cash. Sales tell you how loudly the bell rang; profit tells you how peacefully you will sleep at the end of the month.",
          "Write down every quiet cost beside each item you sell—packaging tape, shipping sleeves, small returns, and the hours you spend packing late at night.",
          "Once you see the honest margin per order, you stop discounting blindly and start choosing products that deserve shelf space."
        ]
      },
      {
        heading: "Sample Page 2 — The Power of a Neat Shelf",
        body: [
          "Whether your shop sits behind teal wooden shutters on a sunny lane or lives on a phone screen, customers notice care in three seconds. Clear labels, honest prices, and tidy grouping build instant trust.",
          "Keep your best-loved items at eye level and explain in two crisp sentences who each product is made for. Confusion slows down even the warmest shopper.",
          "A neat little store with twelve dependable items beats a cluttered warehouse every time."
        ]
      },
      {
        heading: "Sample Page 3 — Follow Up Like a Neighbour",
        body: [
          "Your first sale is an introduction, not the finish line. A polite thank-you note, quick help when something arrives late, and clear refund rules turn nervous newcomers into repeat buyers.",
          "Happy regulars bring friends naturally—without shouting or flashy banners.",
          "Build a business you would gladly recommend to your own family."
        ]
      }
    ]
  },
  {
    id: "b06",
    title: "Pipo and the Cloud Train",
    author: "Tanya Nair",
    category: "Children's books",
    shelf: "bestsellers",
    cover: "assets/covers/b06.jpg",
    mrp: 299,
    price: 194,
    discountPercent: 35,
    pages: 64,
    format: "PDF",
    language: "English",
    seller: {
      name: "Backwater Tales Co.",
      sellerId: "AKASH-001",
      city: "Kochi, Kerala",
      isNew: false,
      badge: null,
      rating: 4.8,
      ratingCount: 275
    },
    description:
      "Every Saturday after afternoon rain, a tiny red-and-brass steam train puffs right off the hilltops and onto a track of fluffy white clouds! Join young Pipo as he collects lost raindrops, waves to green palm valleys far below, and discovers that the best ticket is a curious heart. Ideal for ages 4–9.",
    samplePages: [
      {
        heading: "Sample Page 1 — Choo-Choo Above the Palms",
        body: [
          "Right when the rain clouds began to glow like buttered toast, Pipo heard a cheerful little whistle from behind the tallest coconut tree: Toot-toot! Next stop, Cushion Cloud!",
          "He rubbed his eyes twice. Gleaming bright red with shiny brass buttons, a pint-sized train was chugging smoothly along a railway made of puffed white steam.",
          "A friendly squirrel wearing a tilted blue cap poked his nose out of the window. \"Hop aboard, Pipo! The hills look tiny from up here!\""
        ]
      },
      {
        heading: "Sample Page 2 — The Basket of Sunbeams",
        body: [
          "Past rooftops painted yellow and coral, over winding silver streams and sleepy grazing goats, the Cloud Train drifted higher without a single bump.",
          "In the second carriage sat two sparrows carefully sorting bright golden sunbeams into wicker baskets so they could deliver extra warmth to chilly hill towns.",
          "Pipo got to ring the shiny brass bell once—and three surprised swallows did a happy loop right beside the chimney."
        ]
      },
      {
        heading: "Sample Page 3 — Back Before Tiffin Time",
        body: [
          "\"Will my mother know I zoomed past the clouds?\" Pipo asked as the sun began dipping gently toward the valley.",
          "\"Not unless you tell her,\" winked the squirrel conductor, pressing a round paper star into Pipo's palm. \"And remember—whenever you look up and spot a puff shaped like a wheel, we are right on schedule.\"",
          "Seconds later, the train slid softly down a rainbow curve and dropped Pipo straight onto the warm garden bench, just in time for evening snacks."
        ]
      }
    ]
  },
  {
    id: "b07",
    title: "Saffron Dusk Over Old Stepwells",
    author: "Vikramaditya Joshi",
    category: "Regional language books",
    shelf: "new",
    cover: "assets/covers/b07.jpg",
    mrp: 499,
    price: 374,
    discountPercent: 25,
    pages: 276,
    format: "ePub / PDF",
    language: "Hindi / English Notes",
    seller: {
      name: "Charminar Shelf",
      sellerId: "AKASH-001",
      city: "Hyderabad, Telangana",
      isNew: false,
      badge: null,
      rating: 4.5,
      ratingCount: 64
    },
    description:
      "A bilingual collection of short reflective essays and folk-inspired tales written in warm everyday Hindi with helpful English reading notes alongside. Set around ancient sandstone stepwells glowing with evening clay lamps, each story celebrates neighbours, memory, craft, and quiet wonder.",
    samplePages: [
      {
        heading: "Sample Page 1 — शाम की पहली सीढ़ी (The First Evening Step)",
        body: [
          "सूरज ढलने से ठीक पहले बावड़ी की पीली पत्थर की सीढ़ियाँ हल्के केसरिया रंग में नहा जाती हैं। हर कोने पर रखे छोटे मिट्टी के दीयों की रोशनी पानी के शांत आईने में एक सीधी सुनहरी लकीर बनाती है।",
          "English note: Just before sunset, the pale sandstone steps of the stepwell bathe in soft saffron light. Tiny clay oil lamps placed along the corners draw one steady golden line across the quiet mirror of water.",
          "Locals believe the coolest breeze always reaches the bottom three steps first, carrying stories left behind by travellers who rested here long ago."
        ]
      },
      {
        heading: "Sample Page 2 — पत्थरों की चुप्पी (Silence of the Stone)",
        body: [
          "दोपहर के शोर के बाद जब चिड़ियाँ मेहराबों में लौटने लगती हैं, तब हर पत्थर दिन भर की धूप को धीरे-धीरे छोड़ता है। बुज़ुर्ग कहते हैं कि सुनना आए तो दीवारें भी बात करती हैं।",
          "English note: After the bustle of afternoon, when birds return to the carved arches, every stone slowly releases the day's warmth. Elders say that if you learn how to listen, even walls begin to speak.",
          "This chapter gathers three brief childhood memories told by stone-carvers and musicians from neighboring towns."
        ]
      },
      {
        heading: "Sample Page 3 — दीये और परछाइयाँ (Lamps and Shadows)",
        body: [
          "एक छोटा सा दीपक पूरे आँगन का अंधेरा शायद न मिटा सके, पर पास खड़े हर व्यक्ति के चेहरे पर भरोसा ज़रूर जगा देता है।",
          "English note: One small oil lamp may not erase the darkness across an entire courtyard, yet it reliably lights a quiet sense of reassurance on every face standing nearby.",
          "Use the vocabulary glossary at the end of this bilingual edition to practice reading Hindi rhythms aloud at your own comfortable pace."
        ]
      }
    ]
  },
  {
    id: "b08",
    title: "The Habit of Finishing",
    author: "Siddharth Menon",
    category: "Self-Help",
    shelf: "new",
    cover: "assets/covers/b08.jpg",
    mrp: 349,
    price: 227,
    discountPercent: 35,
    pages: 184,
    format: "ePub",
    language: "English",
    seller: {
      name: "Sabarmati Editions",
      sellerId: "AKASH-001",
      city: "Ahmedabad, Gujarat",
      isNew: false,
      badge: null,
      rating: 4.6,
      ratingCount: 93
    },
    description:
      "Full of good starts and half-finished notebooks? The Habit of Finishing teaches a simple stair-step method to move projects from exciting idea to completed work—without burning out. Packed with tiny daily wins, honest stories, and realistic milestones for students, makers, and busy professionals.",
    samplePages: [
      {
        heading: "Sample Page 1 — Celebrate Small Doorways",
        body: [
          "Starting feels dramatic; finishing feels quiet. Most unfinished dreams stall right in the middle—not because the idea was weak, but because the next step looked ten feet tall.",
          "Cut the staircase down until every step takes twenty minutes or less. Draft one section. Clean one folder. Call one person back.",
          "Momentum prefers modest, repeatable victories over heroic midnight marathons."
        ]
      },
      {
        heading: "Sample Page 2 — Keep Your Compass Visible",
        body: [
          "When you juggle too many side projects at once, none of them reaches the terrace. Choose one active climb per month and park the rest respectfully in an 'Up Next' list.",
          "You are not saying goodbye to your other ideas—you are simply letting the current one breathe long enough to cross the finish line.",
          "One completed project builds more confidence than five promising drafts sitting in a drawer."
        ]
      },
      {
        heading: "Sample Page 3 — Done Beats Imaginary Perfect",
        body: [
          "An imperfect project shared politely teaches you ten times more than a spotless plan kept hidden in your head.",
          "Set a modest finishing date, invite one kind friend to review what you made, and ship version one.",
          "You can always polish the staircase after the door is already open."
        ]
      }
    ]
  },
  {
    id: "b09",
    title: "Mithu's Mango Map",
    author: "Pallavi Chatterjee",
    category: "Children's books",
    shelf: "new",
    cover: "assets/covers/b09.jpg",
    mrp: 249,
    price: 174,
    discountPercent: 30,
    pages: 56,
    format: "ePub / PDF",
    language: "English",
    seller: {
      name: "Gomti Ink House",
      sellerId: "AKASH-001",
      city: "Lucknow, Uttar Pradesh",
      isNew: false,
      badge: null,
      rating: 4.7,
      ratingCount: 112
    },
    description:
      "Mithu, a bright green parakeet with a penchant for sweet summer snacks, draws a zig-zag treasure map leading to the juiciest mango tree in the orchard! Along the stone path, she teams up with a sleepy tortoise and a shy butterfly to learn that sharing the harvest tastes twice as sweet.",
    samplePages: [
      {
        heading: "Sample Page 1 — The Golden Clue",
        body: [
          "Every morning in May, Mithu fluttered out over the sunny garden wall looking for clues. Today, she spotted something dazzling between the green leaves—three bright golden mangoes glowing like tiny lanterns.",
          "\"Squawk! Treasure ahead!\" she cheered, tracing a neat curving path along the garden stones with a fallen twig.",
          "First stop: the mossy pebble bridge. Second stop: the shady banyan swing. Third stop: the sweetest picnic in town!"
        ]
      },
      {
        heading: "Sample Page 2 — Friends Along the Path",
        body: [
          "Halfway down the stone trail, Mithu bumped into Tunu the tortoise carrying a tiny checkered napkin. \"May I follow your map?\" asked Tunu politely. \"I brought extra spoons!\"",
          "A moment later, a fluttery yellow butterfly landed gently on the map corner and pointed toward the breezy upper branch nobody else had noticed.",
          "Suddenly the treasure hunt felt much brighter than flying all alone."
        ]
      },
      {
        heading: "Sample Page 3 — A Sweet Picnic for Three",
        body: [
          "When the three friends reached the coolest patch of grass under the tall orchard tree, a ripe mango tumbled softly onto a bed of leaves right beside them.",
          "Mithu peeled a slice for Tunu, set a tiny drop of sweet nectar on a flower petal for the butterfly, and saved a happy nibble for herself.",
          "\"Best map ever,\" she chirped—and immediately began sketching tomorrow's adventure."
        ]
      }
    ]
  },
  {
    id: "b10",
    title: "Salt, Silk, and Starlight",
    author: "Devika Rao",
    category: "Fiction",
    shelf: "awards",
    cover: "assets/covers/b10.jpg",
    mrp: 649,
    price: 389,
    discountPercent: 40,
    pages: 342,
    format: "ePub / PDF",
    language: "English",
    seller: {
      name: "Chamundi Book Guild",
      sellerId: "AKASH-001",
      city: "Mysuru, Karnataka",
      isNew: false,
      badge: null,
      rating: 4.9,
      ratingCount: 409
    },
    description:
      "Winner of the invented Coastal Writers Prize, this sweeping literary novel follows two sisters—one a master handloom weaver of indigo silk, the other a fearless coastal navigator—whose lives weave back together under a lantern-bright sky. Lush imagery, unforgettable characters, and a soaring sense of home.",
    samplePages: [
      {
        heading: "Sample Page 1 — Indigo Under the Stars",
        body: [
          "At night the loom room smelled of rain-washed stone and indigo dye. Ananya ran her thumb across the fresh border of gold thread, counting softly until her fingers remembered the exact rhythm her grandmother had taught her.",
          "Outside, a salt breeze rolled in from the dark bay, rattling the wooden shutters like knuckles impatient for news.",
          "Every boat anchored along the pale shoreline carried a square of handloom canvas stitched inside its sail—quiet proof that the shore and the sea always depended on one another."
        ]
      },
      {
        heading: "Sample Page 2 — Constellations for the Return",
        body: [
          "Down by the fishing boats, her younger sister Tara tilted her chin upward to trace three steady stars above the headland. She never trusted ink on paper as much as she trusted a clear sky and the pull of the tide.",
          "\"When you see the bright pair lean west,\" Tara told the youngest deckhand, \"turn the rudder gently homeward. The lamp on the cliff will find you before dawn.\"",
          "Behind them, gentle waves murmured along the hulls, patient as an old weaver waiting for morning light."
        ]
      },
      {
        heading: "Sample Page 3 — Two Threads, One Cloth",
        body: [
          "Neither sister imagined that one bolt of silk folded into a cedar chest would travel three hundred leagues and bring back a letter sealed with sea salt.",
          "When the message finally reached the wooden pier at sunrise, the weaving shop opened early for the first time in a year—its doors wide to the ocean wind.",
          "Some stories are stitched slowly, with one thread on land and the other across the stars."
        ]
      }
    ]
  },
  {
    id: "b11",
    title: "Songs of the Red Hills",
    author: "Bishwajit Baruah",
    category: "Regional language books",
    shelf: "awards",
    cover: "assets/covers/b11.jpg",
    mrp: 429,
    price: 279,
    discountPercent: 35,
    pages: 228,
    format: "PDF",
    language: "Assamese / English Parallel",
    seller: {
      name: "Brahmaputra Pages",
      sellerId: "AKASH-001",
      city: "Guwahati, Assam",
      isNew: false,
      badge: null,
      rating: 4.8,
      ratingCount: 157
    },
    description:
      "A luminous parallel-text collection celebrating misty tea hills, bamboo courtyards, and river songs of the Northeast. Presented with poetic Assamese verses beside smooth English translations so new readers and fluent speakers alike can savour every breeze and blossom.",
    samplePages: [
      {
        heading: "Sample Page 1 — কুঁৱলীৰ পাহাৰ (Hills of Morning Mist)",
        body: [
          "ৰাতিপুৱাৰ কোমল কুঁৱলীয়ে সেউজীয়া চাহ বাগিচাবোৰক চাদৰৰ দৰে ঢাকি ৰাখে। দূৰৈৰ নৈখনে ৰূপালী ফিতা হৈ পাহাৰৰ মাজেৰে লাহে লাহে বৈ যায়।",
          "English translation: Soft morning mist drapes the emerald tea gardens like a handwoven shawl. Far below, the river curls gently between the hills like a ribbon of silver.",
          "Written after a quiet walk along a bamboo ridge during early spring, this opening piece sets the unhurried heartbeat of the entire anthology."
        ]
      },
      {
        heading: "Sample Page 2 — ফুলৰ বতাহ (A Breeze of Blossoms)",
        body: [
          "এজাক মৃদু বতাহত ৰঙা ফুলৰ পাহিবোৰ পাতৰ ওপৰত নিঃশব্দে সৰি পৰে। বাঁহৰ ঘৰৰ চোতালত সেই ৰঙে নতুন গানৰ সুৰ কঢ়িয়াই আনে।",
          "English translation: On a gentle breeze, crimson flower petals drift silently over the green leaves. Across the courtyard of the bamboo home, their colour carries the melody of a fresh song.",
          "Each poem in this section includes brief notes on seasonal rhythms, musical imagery, and words loved by local storytellers."
        ]
      },
      {
        heading: "Sample Page 3 — ঘৰলৈ উভতি অহাৰ বাট (The Path Home)",
        body: [
          "যিমানেই দূৰলৈ নাযাওঁ কিয়, পাহাৰৰ সেউজীয়া শান্তি আৰু নৈৰ মৃদু মাতে মনটো সদায় ঘৰলৈকে টানি আনে।",
          "English translation: No matter how far we travel, the calm green stillness of the hills and the soft call of the river always tug the heart gently back home.",
          "A treasured keepsake edition for readers exploring India's vibrant regional literature."
        ]
      }
    ]
  },
  {
    id: "b12",
    title: "Zero-Debt Kitchen Table",
    author: "Harpreet Gill",
    category: "Business/Money",
    shelf: "awards",
    cover: "assets/covers/b12.jpg",
    mrp: 529,
    price: 344,
    discountPercent: 35,
    pages: 260,
    format: "ePub / PDF",
    language: "English",
    seller: {
      name: "Shivalik Print Studio",
      sellerId: "AKASH-001",
      city: "Chandigarh",
      isNew: false,
      badge: null,
      rating: 4.7,
      ratingCount: 231
    },
    description:
      "Honoured in our sample Readers' Choice list, this warm and realistic guide shows Indian families how to clear nagging credit balances using simple glass-jar buckets, calm monthly conversations over tea, and step-by-step payoff snowballs. Zero jargon, maximum relief.",
    samplePages: [
      {
        heading: "Sample Page 1 — Start With Tea, Not Panic",
        body: [
          "Money conversations rarely go well when everyone is tired or rushing out the door. Pour two cups of warm tea, spread your statements calmly on the kitchen table, and list every balance on a single sheet of paper.",
          "Seeing the exact total—even if it feels uncomfortable for five minutes—immediately shrinks the fog. Monsters look far smaller once you switch on the kitchen lamp.",
          "Remember: you are a team sitting on the same side of the table, solving a puzzle together."
        ]
      },
      {
        heading: "Sample Page 2 — The Three Clear Jars",
        body: [
          "Imagine three tidy glass jars lined up beside the kettle. Jar One covers everyday essentials. Jar Two shields your family from surprise repairs or clinic bills. Jar Three chips away steadily at your smallest balance first.",
          "Every time one tiny balance hits zero, celebrate modestly—and roll that freed-up amount straight into the next jar.",
          "Small wins stack up faster than complicated interest charts suggest."
        ]
      },
      {
        heading: "Sample Page 3 — Breathing Room Is Real Wealth",
        body: [
          "The best part of clearing debt is not bragging about numbers. It is the quiet freedom to say yes to a weekend train trip, a skill course, or an unhurried evening without worrying about next month's bill.",
          "Give yourself patience, steady habits, and kindness along the way.",
          "A calm kitchen table builds a resilient future."
        ]
      }
    ]
  },
  {
    id: "b13",
    title: "Milo and the Paper Moon",
    author: "Anaya Fernandes",
    category: "Children's books",
    shelf: "new",
    cover: "assets/covers/b13.svg",
    mrp: 299,
    price: 194,
    discountPercent: 35,
    pages: 32,
    format: "PDF",
    language: "English",
    seller: {
      name: "Little Lantern Books",
      sellerId: "AKASH-001",
      city: "Kochi, Kerala",
      isNew: false,
      badge: null,
      rating: 4.8,
      ratingCount: 163
    },
    description:
      "A gentle picture story for ages 3-7. Every night Milo folds a paper moon and hangs it above his little house, until one evening the real moon goes missing from the sky. With his paper moon in hand, Milo tiptoes past sleeping rooftops to find out where the moon has gone. Big pictures, few words, and a soft ending to read before bed.",
    samplePages: [
      {
        heading: "Picture Page 1 — Milo Finds a Folded Moon",
        picture: "assets/pictures/b13-p1.svg",
        body: [
          "On the hill behind Milo's house, the night sky was so dark that even the crickets whispered. Milo opened his pocket and unfolded a small paper moon he had made that afternoon.",
          "The paper moon glowed softly, like a lamp made of butter. Milo held it up high, and for a moment the whole hill looked like it was smiling back at him."
        ]
      },
      {
        heading: "Picture Page 2 — The Moon Follows Him Home",
        picture: "assets/pictures/b13-p2.svg",
        body: [
          "Milo walked home past rooftops and sleepy lanterns. The real moon was nowhere to be seen, but his paper moon bobbed along beside him, lighting every step.",
          "At his gate, Milo stopped. Somewhere above the chimneys, something silver winked at him — just once, like a secret."
        ]
      },
      {
        heading: "Picture Page 3 — A Sky Full of Paper Stars",
        picture: "assets/pictures/b13-p3.svg",
        body: [
          "Milo folded a paper plane, placed his paper moon gently inside it, and let it fly. Up it went, past the rooftops, past the sleepy clouds.",
          "And in the morning, when Milo woke up, the sky was full of tiny paper stars — and the real moon was back, shining brighter than ever."
        ]
      }
    ]
  },
  {
    id: "b14",
    title: "The Elephant Who Painted Rainbows",
    author: "Kiran Bhatt",
    category: "Children's books",
    shelf: "bestsellers",
    cover: "assets/covers/b14.svg",
    mrp: 349,
    price: 227,
    discountPercent: 35,
    pages: 40,
    format: "PDF",
    language: "English",
    seller: {
      name: "Peacock Feather Press",
      sellerId: "AKASH-001",
      city: "Jaipur, Rajasthan",
      isNew: false,
      badge: null,
      rating: 4.9,
      ratingCount: 201
    },
    description:
      "A bright animal picture book for ages 3-8. Nila the elephant loves colours, but her grey jungle feels dull after the monsoon. With a trunk full of paint and help from her animal friends, Nila paints the biggest rainbow the river has ever seen. Big pictures on every page, with a short, happy story to read aloud together.",
    samplePages: [
      {
        heading: "Picture Page 1 — Nila Finds Her Colours",
        picture: "assets/pictures/b14-p1.svg",
        body: [
          "Nila the elephant kept four paint pots under the big mango tree: red like chillies, yellow like marigolds, green like fresh leaves, and blue like the evening sky.",
          "Every morning she dipped her trunk into a pot and painted one small thing — a stone, a leaf, a sleepy snail — just to see it smile."
        ]
      },
      {
        heading: "Picture Page 2 — A Rainbow Over the River",
        picture: "assets/pictures/b14-p2.svg",
        body: [
          "One cloudy morning the river looked grey and sleepy. Nila lifted her trunk high and painted a great arc across the sky — red, orange, yellow, green and blue.",
          "The river woke up at once. Fish jumped, frogs sang, and even the clouds stepped aside to let the rainbow shine."
        ]
      },
      {
        heading: "Picture Page 3 — Every Colour Has a Friend",
        picture: "assets/pictures/b14-p3.svg",
        body: [
          "Under the rainbow, Nila's friends gathered — a red fox, a yellow duck, and a blue kingfisher. Each one picked a favourite colour and painted a little picture of their own.",
          "From that day on, the jungle was never grey again. Every colour had a friend, and every friend had a colour."
        ]
      }
    ]
  },
  {
    id: "b15",
    title: "Marina Morning: A Chennai Picture Walk",
    author: "Divya Krishnan",
    category: "Children's books",
    shelf: "trending",
    cover: "assets/covers/b15.svg",
    mrp: 399,
    price: 259,
    discountPercent: 35,
    pages: 36,
    format: "PDF",
    language: "English",
    seller: {
      name: "Marina Shore Books",
      sellerId: "AKASH-001",
      city: "Chennai, Tamil Nadu",
      isNew: false,
      badge: null,
      rating: 4.7,
      ratingCount: 98
    },
    description:
      "A picture walk along Marina Beach in Chennai, for ages 4-9. Join two children and their grandmother on an early morning walk — fishing boats coming home, kites over the sand, filter coffee at a little stall, and the lighthouse winking as evening falls. Big pictures of Chennai on every page, with a short story to read aloud together.",
    samplePages: [
      {
        heading: "Picture Page 1 — Sunrise on the Sand",
        picture: "assets/pictures/b15-p1.svg",
        body: [
          "Before the city woke up, the sun rose over Marina Beach like a big orange laddu. Fishing boats bobbed home on the waves, and the sand was cool under bare feet.",
          "Grandmother pointed at the lighthouse in the distance. 'That light has watched over Chennai for a hundred years,' she said. 'It never sleeps.'"
        ]
      },
      {
        heading: "Picture Page 2 — Kites, Filter Coffee and Seagulls",
        picture: "assets/pictures/b15-p2.svg",
        body: [
          "By mid-morning the beach was full of kites — red ones, green ones, and one shaped like a fish. Seagulls swooped low, hoping for crumbs.",
          "At a little stall, the coffee man poured filter coffee from high above the tumbler, making it frothy and sweet. 'One sip,' said Grandmother, 'and the whole morning tastes better.'"
        ]
      },
      {
        heading: "Picture Page 3 — The Lighthouse Winks Goodnight",
        picture: "assets/pictures/b15-p3.svg",
        body: [
          "As evening fell, the lighthouse switched on its great golden eye. Its beam swept slowly across the sea, winking at every boat on its way home.",
          "The children waved back at the light. 'Goodnight, Marina,' they whispered. 'See you tomorrow morning.'"
        ]
      }
    ]
  }
];

function getBookById(id) {
  return STORE_BOOKS.find(function (book) {
    return book.id === id;
  }) || null;
}

function getBooksByShelf(shelf) {
  return STORE_BOOKS.filter(function (book) {
    return book.shelf === shelf;
  });
}

function getBooksByCategory(category) {
  return STORE_BOOKS.filter(function (book) {
    return book.category === category;
  });
}
