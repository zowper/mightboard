export type TaskmasterMode = 'seated' | 'roaming';
export type TaskmasterTimeSeconds = 45 | 60 | 90 | 120 | 180;

export interface TaskmasterTask {
  id: string;
  title: string;
  wording: string;
  timeSeconds: TaskmasterTimeSeconds;
  mode: TaskmasterMode;
  judgeTip: string;
  isLiveFinal?: boolean;
}

export const TASKMASTER_MODE_META: Record<
  'all' | TaskmasterMode,
  { label: string; shortLabel: string; description: string }
> = {
  all: {
    label: 'All Tasks',
    shortLabel: 'All',
    description: 'Full mix of tabletop whiteboard tasks and living-room roaming capers.',
  },
  seated: {
    label: 'Seated / Whiteboard Only',
    shortLabel: 'Seated',
    description: 'Zero getting up — pure markers, whiteboards, wit, sketching, and acting.',
  },
  roaming: {
    label: 'Living-Room Roaming',
    shortLabel: 'Roaming',
    description: 'Cozy, mess-free scavenger hunts and stunts using everyday household items.',
  },
};

export const TASKMASTER_TASKS: TaskmasterTask[] = [
  // ==================== SEATED / WHITEBOARD-ONLY TASKS (50) ====================
  {
    id: 'tm-s01',
    title: 'The Majestic Self-Portrait',
    wording:
      'Draw the most flattering portrait of the Taskmaster using only your non-dominant hand — and without looking down at your whiteboard. Most flattering masterpiece wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Flattery counts double. Award bonus points for regal eyebrows and punish anything resembling a potato.',
  },
  {
    id: 'tm-s02',
    title: 'One-Line Masterpiece',
    wording:
      'Draw a recognizable elephant in a single continuous marker stroke. If your marker lifts off the whiteboard, you must start over. Most majestic one-line elephant wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Verify the line truly never broke. Extra points for an elephant with unmistakable charisma.',
  },
  {
    id: 'tm-s03',
    title: 'The Most Outrageous Excuse',
    wording:
      'Write a two-sentence note explaining why you are 45 minutes late to your own wedding. Most hilariously plausible yet outrageous excuse wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Look for razor-sharp comedic timing and overly specific mundane details.',
  },
  {
    id: 'tm-s04',
    title: 'Secretly Tallest',
    wording:
      'Make yourself appear as tall as humanly possible while keeping both hips firmly planted on your chair. Tallest silhouette at the buzzer wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Check for sneaking feet off the floor or lifting off the seat. Whiteboards held aloft are totally fair play!',
  },
  {
    id: 'tm-s05',
    title: 'The World’s Worst Superpower',
    wording:
      'Invent a superhero with a completely useless power, draw their costume on your whiteboard, and deliver their dramatic 5-second catchphrase. Most hilariously useless hero wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'The delivery of the catchphrase should sway at least half your points.',
  },
  {
    id: 'tm-s06',
    title: 'Backwards Alphabet Sprint',
    wording:
      'Write the entire alphabet backwards from Z to A on your whiteboard as neatly and completely as you can. Most accurate and legible wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Inspect closely for skipped letters like Q or J. Deductions for illegible hieroglyphics!',
  },
  {
    id: 'tm-s07',
    title: 'The Dramatic Movie Trailer',
    wording:
      'Pitch the most gripping blockbuster movie trailer about an ordinary toaster. Write the movie title on your whiteboard and perform the voiceover. Most cinema-worthy pitch wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Reward gravelly narrator voices, imaginary explosions, and absurd taglines.',
  },
  {
    id: 'tm-s08',
    title: 'Four-Word Heartbreak',
    wording:
      'Write the saddest story in human history on your whiteboard using exactly four words. Most emotionally devastating wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Strictly count the words! Five words is an immediate cheeky 0 DQ if you are feeling strict.',
  },
  {
    id: 'tm-s09',
    title: 'The Balanced Board',
    wording:
      'Balance your whiteboard marker on top of your whiteboard in the most precarious, gravity-defying position you can hold for 5 full seconds. Boldest balance still standing wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Reward bold vertical angles and theatrical nervousness as the 5 seconds tick down.',
  },
  {
    id: 'tm-s10',
    title: 'Brand New Holiday',
    wording:
      'Invent a brand-new national holiday. Write its name, date, and bizarre main tradition on your whiteboard, then sell it to the table. Most gloriously original holiday wins.',
    timeSeconds: 120,
    mode: 'seated',
    judgeTip:
      'Ask yourself: would you genuinely take a Tuesday off work to celebrate this?',
  },
  {
    id: 'tm-s11',
    title: 'Eyes-Closed Architect',
    wording:
      'Close your eyes and draw a haunted house with a ghost, a crooked moon, and a tree. Do not open your eyes until the buzzer sounds. Most recognizable blind masterpiece wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Floating doors and ghosts drawn way off the board are comedy gold — reward brave scale.',
  },
  {
    id: 'tm-s12',
    title: 'The Compliment Duel',
    wording:
      'Write the most wildly over-the-top, poetic compliment about the person sitting to your left. Read it aloud while maintaining unbroken eye contact. Most gloriously sincere compliment wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Dock a point if they giggle mid-recital. Reward Shakespearean sincerity.',
  },
  {
    id: 'tm-s13',
    title: 'Highest Unique Number',
    wording:
      'Without talking, write a whole number between 1 and 50 on your whiteboard. Whoever writes the highest UNIQUE number wins! Duplicates score 0.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Pure game-theory chaos. Reveal simultaneously on 3 — anyone who matched gets a merciless 0!',
    isLiveFinal: true,
  },
  {
    id: 'tm-s14',
    title: 'Fake Historical Fact',
    wording:
      'Invent a completely fake historical fact about the year 1842 and deliver it with professorial authority. Most believable nonsense wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Bonus points if at least one player squints and asks, “Wait, is that actually true?”',
  },
  {
    id: 'tm-s15',
    title: 'Animal Hybrid Designer',
    wording:
      'Combine two completely unrelated animals into one glorious new species. Sketch it, name it, and list its one fatal weakness. Most unforgettable creature wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'A brilliant portmanteau name plus a hilarious weakness beats pure artistic polish.',
  },
  {
    id: 'tm-s16',
    title: 'The Tiny Masterpiece',
    wording:
      'Draw the smallest recognizable bicycle possible in the very center of your whiteboard. Smallest one the Taskmaster can still identify wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'If it just looks like two dots and a smudge, be ruthless! It must genuinely read as a bicycle.',
  },
  {
    id: 'tm-s17',
    title: 'Silent Emotion',
    wording:
      'Using only your face and shoulders (no hands, no sounds), perform “discovering you accidentally texted your boss instead of your best friend.” Most painfully recognizable performance wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Have contestants perform one by one in the spotlight. Reward the slow dawning horror.',
  },
  {
    id: 'tm-s18',
    title: 'Five-Second Jingle',
    wording:
      'Write and perform a catchy 5-second radio jingle for “Soggy Socks: The World’s Dampest Footwear.” Lyrics on your whiteboard. Catchiest jingle wins.',
    timeSeconds: 120,
    mode: 'seated',
    judgeTip:
      'Total commitment beats pitch perfection every single time.',
  },
  {
    id: 'tm-s19',
    title: 'Most Words Starting With M',
    wording:
      'Write as many real, valid English words starting with the letter M as you can. Plurals and proper nouns do not count. Most unique words wins!',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Challenge any suspicious spellings! Bonus respect for delightfully obscure M-words.',
    isLiveFinal: true,
  },
  {
    id: 'tm-s20',
    title: 'Rebrand a Boring Vegetable',
    wording:
      'Design a luxury perfume ad campaign on your whiteboard for the humble turnip. Include a pretentious French-sounding tagline. Most seductively pretentious campaign wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Reward whispered perfume-commercial delivery and dramatic eyebrow raises.',
  },
  {
    id: 'tm-s21',
    title: 'The Perfect Circle',
    wording:
      'Draw the single most geometrically perfect large circle on your whiteboard. You get ONE stroke — no erasing and no tracing objects. Most flawless circle wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Hold all boards up side by side. Tiny coin-sized circles should be mocked and marked down.',
    isLiveFinal: true,
  },
  {
    id: 'tm-s22',
    title: 'Acronym Decoder',
    wording:
      'Invent what the secret top-level government agency “P.A.N.C.A.K.E.” actually stands for. Write it on your board and brief the room. Most hilariously plausible spy agency wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Check that every letter matches P-A-N-C-A-K-E in order. Reward spy-thriller seriousness.',
  },
  {
    id: 'tm-s23',
    title: 'The Dramatic Weather Report',
    wording:
      'Draw a wildly inaccurate weather map of this exact room on your whiteboard and present a 15-second evening forecast. Most dramatic broadcast wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Look for localized cold fronts near the snack bowl and 90% chance of sarcasm.',
  },
  {
    id: 'tm-s24',
    title: 'No-E Autobiography',
    wording:
      'Write a three-sentence life story about yourself WITHOUT using the letter E anywhere on your whiteboard. Longest valid story wins.',
    timeSeconds: 120,
    mode: 'seated',
    judgeTip:
      'Audit every single word for sneaky E’s! One stray E is a classic Taskmaster disqualification.',
  },
  {
    id: 'tm-s25',
    title: 'The Human Sound Effect',
    wording:
      'Pick one everyday appliance (blender, printer jam, microwave, etc.), write it secretly on your board, and perform its sound with your voice alone. Most eerily accurate sound wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Let the table guess first — if everyone recognizes the sound instantly, that’s 5-point artistry.',
  },
  {
    id: 'tm-s26',
    title: 'Portrait of a Mystery Guest',
    wording:
      'Draw a famous celebrity using ONLY geometric shapes (circles, triangles, squares, rectangles). Most recognizable geometric celebrity wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'No sneaky curved hair scribbles! Pure geometry only.',
  },
  {
    id: 'tm-s27',
    title: 'The Politeness Champion',
    wording:
      'Write the most passive-aggressively polite sticky note to a roommate who keeps eating your labeled yogurt. Read it with a warm smile. Most venomously polite note wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Maximum points for weaponized smiley faces and phrases like “just a gentle reminder.”',
  },
  {
    id: 'tm-s28',
    title: 'Upside-Down Artist',
    wording:
      'Without turning your whiteboard around, write your full name upside-down so that when you flip the board 180° at the buzzer, it reads right-side-up. Most legible flipped name wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Flip every board at the end — mirrored letters are hilarious, but true upside-down mastery wins 5.',
  },
  {
    id: 'tm-s29',
    title: 'The Hand Sculpture',
    wording:
      'Using only your two hands (no props), strike a shadow-puppet or hand-sculpture pose representing “a grumpy crab guarding treasure.” Hold it! Most unmistakably grumpy crab wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Judge pure silhouette drama and facial commitment.',
  },
  {
    id: 'tm-s30',
    title: 'One-Star Review',
    wording:
      'Write a scathing 1-star online review of the Moon. Mention at least two petty, unreasonable complaints. Most magnificently petty review wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      '“Too bright at night, terrible parking, zero Wi-Fi” — reward peak internet reviewer energy.',
  },
  {
    id: 'tm-s31',
    title: 'The Boldest Bluff',
    wording:
      'Write one outrageous “fact” about yourself that is either 100% true or a barefaced lie. The Taskmaster must guess True or Lie — fool them to score big!',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Interrogate each contestant for 10 seconds before guessing. Reward straight-faced audacity.',
  },
  {
    id: 'tm-s32',
    title: 'Alphabetical Menu',
    wording:
      'Invent a fancy 5-course dinner where each course starts with the next consecutive letter of the alphabet (e.g., A-B-C-D-E or M-N-O-P-Q). Most appetizingly absurd menu wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Most deliciously absurd five-course tasting menu takes top marks.',
  },
  {
    id: 'tm-s33',
    title: 'Whiteboard Hat Couture',
    wording:
      'Transform your whiteboard (and marker if helpful) into the most avant-garde high-fashion runway hat. Model it on the chair catwalk. Most runway-ready hat wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Bonus points for giving the hat a pretentious designer title and a fierce runway pout.',
  },
  {
    id: 'tm-s34',
    title: 'The Exact 30-Second Guess',
    wording:
      'Close your eyes when the Taskmaster says GO. Raise your whiteboard high when you believe EXACTLY 30 seconds have elapsed. Closest wins!',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Watch the timer silently! Anyone who peeks or counts aloud is immediately disqualified.',
    isLiveFinal: true,
  },
  {
    id: 'tm-s35',
    title: 'Ode to Cheese (Haiku)',
    wording:
      'Compose a proper 5-7-5 syllable haiku celebrating the magic of cheese. Write it neatly on your whiteboard and recite it solemnly. Most poetic, syllable-perfect haiku wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Count the syllables on your fingers! A rogue 8-syllable middle line deserves stern judgment.',
  },
  {
    id: 'tm-s36',
    title: 'Map of Your Brain',
    wording:
      'Draw a labeled pie chart or map showing what is currently occupying 100% of your brain right now. Most hilariously honest map wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Look for painfully relatable tiny slices like “2% remembering why I walked into the kitchen.”',
  },
  {
    id: 'tm-s37',
    title: 'The Whispered Opera',
    wording:
      'Write a completely mundane grocery list of 5 items, then sing it as a tragic, sweeping Italian opera — at whisper volume. Most heart-wrenching whispered aria wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Reward hand-over-heart tragedy over “semi-skimmed milk” and “paper towels.”',
  },
  {
    id: 'tm-s38',
    title: 'Draw With Your Elbow',
    wording:
      'Tuck your marker into the crook of your elbow (or hold it with only your pinky and thumb) and draw a majestic castle. Most regal castle wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Strictly enforce the grip! Any sneaky index-finger assistance drops them straight to 1 point.',
  },
  {
    id: 'tm-s39',
    title: 'Rename the Room',
    wording:
      'Design a medieval tavern sign on your whiteboard renaming this very room based on the people currently sitting in it. Most charming tavern sign wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Think “The Sleepy Badger & Cold Tea” — reward charming crest illustrations.',
  },
  {
    id: 'tm-s40',
    title: 'The Slow-Motion Sneeze',
    wording:
      'Perform the most cinematic, 10-second ultra-slow-motion sneeze from your seat — ending in a triumphant recovery. Most Oscar-worthy sneeze wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Look for the quivering nose buildup and Oscar-worthy dramatic recoil.',
  },
  {
    id: 'tm-s41',
    title: 'Ten-Word Action Thriller',
    wording:
      'Write a complete action movie plot — beginning, twist, and finale — in EXACTLY ten words on your whiteboard. Most explosive ten-word blockbuster wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Count every word aloud. Reward explosive twists crammed into tiny phrasing.',
  },
  {
    id: 'tm-s42',
    title: 'The Warning Sign',
    wording:
      'Draw an official yellow-style cautionary warning sign warning visitors about ONE specific quirk of the Taskmaster. Funniest and most accurate sign wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'Be magnanimous! If they roast you brilliantly, swallow your pride and hand out 5 points.',
  },
  {
    id: 'tm-s43',
    title: 'Aristocrat Portrait Swap',
    wording:
      'Draw the person sitting directly across from you — EXCEPT you must give them an extraordinarily fancy mustache and monocle. Most distinguished portrait wins.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Judge both likeness AND aristocrat energy.',
  },
  {
    id: 'tm-s44',
    title: 'Alien Field Report',
    wording:
      'You are an alien anthropologist observing humans for the first time. Write a 2-sentence field report explaining what “applause” is. Most hilariously deadpan report wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      '“Humans violently slap their limbs together to signal approval” — reward deadpan alien logic.',
  },
  {
    id: 'tm-s45',
    title: 'The Invisible Trophy',
    wording:
      'Deliver a tearful 15-second acceptance speech for winning “Most Suspiciously Quiet Person in a Grocery Store.” Hold your whiteboard like a golden statue. Most moving speech wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Reward thanking imaginary agents, dabbing invisible tears, and dramatic pauses.',
  },
  {
    id: 'tm-s46',
    title: 'Connect the Random Dots',
    wording:
      'Close your eyes and place 7 random dots on your whiteboard. Open your eyes and connect all 7 dots into one glorious constellation — then name its myth. Most wondrous legend wins.',
    timeSeconds: 90,
    mode: 'seated',
    judgeTip:
      'All 7 dots must be used! Reward mythological storytelling around bizarre shapes.',
  },
  {
    id: 'tm-s47',
    title: 'Final Word Chain',
    wording:
      'Write a chain of words where each new word starts with the LAST letter of the previous word (e.g., CAT → TIGER → ROBOT). Longest valid chain wins!',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'No repeating words! Double-check every handoff letter before awarding the 5-point crown.',
    isLiveFinal: true,
  },
  {
    id: 'tm-s48',
    title: 'The Royal Seal',
    wording:
      'Design a personal family coat of arms on your whiteboard featuring 3 objects that truly define your personality, plus a dramatic motto. Most noble crest wins.',
    timeSeconds: 120,
    mode: 'seated',
    judgeTip:
      'Look for delightfully honest mottos like “Always Five Minutes Late, Always Holding Iced Coffee.”',
    isLiveFinal: true,
  },
  {
    id: 'tm-s49',
    title: 'The Second-Biggest Animal',
    wording:
      'Secretly write the name of a real, living animal on your whiteboard and reveal together at the buzzer. Whoever named the SECOND-largest animal wins! The single largest animal and any duplicates score 0.',
    timeSeconds: 45,
    mode: 'seated',
    judgeTip:
      'Pure Taskmaster bluffing! Everyone fears picking Blue Whale — watch who sneaks in with Elephant or Giraffe.',
    isLiveFinal: true,
  },
  {
    id: 'tm-s50',
    title: 'Impress Without Moving Your Feet',
    wording:
      'Impress the Taskmaster in the most unforgettable way possible without lifting either foot off the floor or leaving your chair. Most astonishing seated display wins.',
    timeSeconds: 60,
    mode: 'seated',
    judgeTip:
      'Classic open-ended Taskmaster magic — reward bold loopholes, hidden talents, and sheer nerve.',
  },

  // ==================== LIVING-ROOM ROAMING TASKS (38) ====================
  {
    id: 'tm-r01',
    title: 'The Most Impressively Round Object',
    wording:
      'Bring the Taskmaster the most surprisingly, satisfyingly round object from anywhere in the house without breaking or spilling anything. Most astonishingly round object wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Test roundness carefully — bonus points for unexpected items that aren’t just a plain ball.',
  },
  {
    id: 'tm-r02',
    title: 'Cozy Fortress Architect',
    wording:
      'Build the most regal throne or cozy fort around your chair using only blankets, pillows, and cushions you can gather before the buzzer. Most majestic throne wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Judge structural majesty, comfort level, and how smug the contestant looks sitting inside it.',
  },
  {
    id: 'tm-r03',
    title: 'The Exact One-Pound Mystery',
    wording:
      'Fetch a single household object that you believe weighs as close to 1 pound (450g) as possible — without using a scale or reading a weight label. Closest to 1 pound wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Heft each item in your hand like a human balance scale (or use a kitchen scale if nearby!).',
  },
  {
    id: 'tm-r04',
    title: 'Instant Red-Carpet Disguise',
    wording:
      'Assemble the most unrecognizable celebrity incognito disguise using everyday items from around the home, then strut back into the room. Most convincing disguise wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Sunglasses, scarves, colanders, oversized sweaters — reward fearless fashion instincts.',
  },
  {
    id: 'tm-r05',
    title: 'The Rainbow Scavenger',
    wording:
      'Gather 5 separate small objects — one Red, one Yellow, one Green, one Blue, and one Purple — and arrange them in rainbow order in front of you. Truest, boldest rainbow wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Inspect questionable shades! “Is that really purple or just sad gray?” is a vital Taskmaster question.',
  },
  {
    id: 'tm-r06',
    title: 'The Best Gift for the Taskmaster',
    wording:
      'Find an item already in this home and pitch it to the Taskmaster as a priceless, life-changing birthday gift. Most persuasive pitch wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Presentation is everything — a humble wooden spoon pitched like an ancient relic is pure 5-point magic.',
  },
  {
    id: 'tm-r07',
    title: 'Sock Puppet Theater',
    wording:
      'Fetch one clean sock, turn it into a memorable puppet character, and perform a 15-second dramatic monologue introducing them to the group. Most charismatic sock puppet wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Reward distinct puppet voices and whether you genuinely forgot a human hand was inside it.',
  },
  {
    id: 'tm-r08',
    title: 'The Tallest Free-Standing Tower',
    wording:
      'Build the tallest free-standing tower on the floor or table using safe, unbreakable household items (books, cushions, boxes, cups). Tallest tower still standing after 5 hands-off seconds wins!',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Count down 5 dramatic seconds while everyone holds their breath. Toppled towers score a tragic 1.',
  },
  {
    id: 'tm-r09',
    title: 'Museum of Ordinary Things',
    wording:
      'Find the single most boring object in this house, place it on your whiteboard as a pedestal, and give it a breathless museum audio-guide tour. Most riveting tour of the dullest item wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'The duller the object and the more reverent the voice, the higher the score.',
  },
  {
    id: 'tm-r10',
    title: 'The Oldest Artifact',
    wording:
      'Bring back the oldest-looking (or genuinely oldest!) safe item you can find in the home and defend its ancient provenance. Most convincingly ancient artifact wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Vintage books, nostalgic mugs, dusty VHS tapes, or grandma’s cookbook — reward great stories.',
  },
  {
    id: 'tm-r11',
    title: 'The Cozy Hat Parade',
    wording:
      'Find something in this home that is NOT a hat, wear it proudly on your head without holding it with your hands, and deliver a royal decree. Most majestic hands-free non-hat wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Hands-free stability counts! Colanders, slippers, plushies, and folded towels are all legendary choices.',
  },
  {
    id: 'tm-r12',
    title: 'The Quietest Instrument',
    wording:
      'Find two household items and play a recognizable 5-second melody or beat on them — softly enough not to wake a sleeping cat. Most musical stealth performance wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Judge musicality, rhythm, and genuine stealth.',
  },
  {
    id: 'tm-r13',
    title: 'Matching Mystery Pair',
    wording:
      'Bring back TWO objects from different rooms that look strangely like long-lost siblings and explain their family tree. Most uncannily related pair wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Reward uncanny color/shape matches and ridiculous soap-opera backstories.',
  },
  {
    id: 'tm-r14',
    title: 'The Spoon Relay Balance',
    wording:
      'Fetch a spoon and one small unbreakable item (like a rolled sock, grape, or coaster). Balance the item on the spoon and walk a full lap around the room. Boldest clean lap wins!',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Speed matters, but grace and absurdly oversized items balanced on tiny spoons earn bonus flair.',
  },
  {
    id: 'tm-r15',
    title: 'Page 24 Prophecy',
    wording:
      'Fetch a book from a shelf, open it to page 24, and dramatically read the very first full sentence as a prophecy for the rest of tonight. Most ominously fitting prophecy wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Award 5 points to whoever nails the mystical fortune-teller delivery.',
  },
  {
    id: 'tm-r16',
    title: 'The Most Useful Emergency Item',
    wording:
      'Grab the single weirdest item within 20 steps that you could plausibly justify bringing to a deserted island and defend your survival plan in 15 seconds. Most persuasive survival pitch wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Grill them with one skeptical follow-up question to test their survival logic.',
  },
  {
    id: 'tm-r17',
    title: 'Tiny Still-Life Gallery',
    wording:
      'Gather 3 small household objects and arrange them on your whiteboard into a dramatic still-life face, then give your creation a first name. Most expressive face wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Bonus points if you can immediately see the personality in the eyes.',
  },
  {
    id: 'tm-r18',
    title: 'The Most Impressive Shadow',
    wording:
      'Using household objects and room lighting (or a phone flashlight), cast the most recognizable or dramatic shadow on a wall or whiteboard. Most unmistakable shadow wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Look for genuine “whoa!” moments rather than vague blobs.',
  },
  {
    id: 'tm-r19',
    title: 'Longest Safe Chain',
    wording:
      'Build the longest continuous touching chain on the floor using only soft, safe items (scarves, sweaters, cushions, belts, socks). Longest neat chain wins!',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Every item must touch the next — and remind everyone they have to tidy up right after!',
  },
  {
    id: 'tm-r20',
    title: 'The Cozy Slipper Curling',
    wording:
      'Fetch a rolled-up pair of socks or slipper and slide it across the floor toward a whiteboard placed 8 feet away. Closest to the center of the board wins!',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'One official throw per player! Play out any sudden-death tie with Olympic commentator energy.',
    isLiveFinal: true,
  },
  {
    id: 'tm-r21',
    title: 'The Secretly Alphabetical Trio',
    wording:
      'Bring back 3 household items whose real names start with the exact same letter as YOUR first name. Most creative valid trio wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Watch out for stretching definitions like “Blue-colored Mug” — only genuine noun names count!',
  },
  {
    id: 'tm-r22',
    title: 'Infomercial Pitch',
    wording:
      'Grab a completely ordinary kitchen utensil and perform a frantic 20-second late-night TV infomercial solving an imaginary everyday crisis. Most irresistible sales pitch wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      '“Are YOU tired of bananas just sitting there?!” — reward big hand gestures and fake discounts.',
  },
  {
    id: 'tm-r23',
    title: 'The Softest Thing in the House',
    wording:
      'Bring back the single softest, coziest thing you can find in the entire home. The Taskmaster will perform a blindfolded cheek-test if necessary. Supreme cloudiest object wins.',
    timeSeconds: 60,
    mode: 'roaming',
    judgeTip:
      'Rate purely on supreme tactile cloudiness.',
  },
  {
    id: 'tm-r24',
    title: 'Camouflage Master',
    wording:
      'Blend into one corner or piece of furniture in this room using nearby blankets, cushions, or clothes. Most invisible ninja when the buzzer hits wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Reward bold stealth — peeking eyes or sticking-out socks lose crucial ninja credibility.',
  },
  {
    id: 'tm-r25',
    title: 'The Most Unlikely Mug',
    wording:
      'Bring back the funniest, quirkiest, or most interesting empty mug or cup in the kitchen and pitch why it deserves to be the official Taskmaster Chalice. Most worthy chalice wins.',
    timeSeconds: 60,
    mode: 'roaming',
    judgeTip:
      'Award points for handle comfort, nostalgic slogans, and sheer goblet majesty.',
  },
  {
    id: 'tm-r26',
    title: 'Action Figure Stand-In',
    wording:
      'Find a small household object that best represents your exact vibe today, place it on the table, and introduce it in the third person. Most eerily accurate stand-in wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'A slightly tilted coaster or a cozy teabag — reward deadpan self-awareness.',
  },
  {
    id: 'tm-r27',
    title: 'The Great Book-Balance Walk',
    wording:
      'Fetch a hardcover book, balance it flat on your head, walk smoothly across the room, turn around, and sit back down without touching it. Most regal, hands-free walk wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Most regal posture wins 5 points; bonus points for stacking a second book!',
  },
  {
    id: 'tm-r28',
    title: 'Mystery Sound Box',
    wording:
      'Behind your back, bring one safe item that makes an unusual sound (click, crinkle, chime, zip). Make the sound once — most baffling sound wins!',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Have everyone guess what made the noise before the dramatic reveal.',
  },
  {
    id: 'tm-r29',
    title: 'The Tiny Obstacle Course',
    wording:
      'Using 3 coasters or rolled socks, invent a 10-second tabletop finger-parkour course and narrate your fingers completing it like an X-Games announcer. Most thrilling broadcast wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Reward tiny finger backflips and breathless sports commentary.',
  },
  {
    id: 'tm-r30',
    title: 'The Most Dramatic Cape',
    wording:
      'Fashion a heroic cape from a towel, blanket, or scarf, enter the room with a sweeping doorway reveal, and declare your heroic oath. Most unforgettable entrance wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'A proper cape swoosh on exit or spin is worth at least +2 instant style points.',
  },
  {
    id: 'tm-r31',
    title: 'Three-Item Time Capsule',
    wording:
      'Collect 3 safe items from around the room to seal into a time capsule for the year 3025 and explain to future historians what they reveal about us. Funniest future-history wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Reward wildly misinterpreted future archaeology explanations.',
  },
  {
    id: 'tm-r32',
    title: 'The Coaster Tower of Doom',
    wording:
      'Find a stackable set of coasters, cups, or coasters-and-spoons and build the widest cantilevered overhang off the edge of the table. Furthest overhang standing for 3 hands-off seconds wins!',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Measure the furthest horizontal overhang! Gravity is the ultimate referee.',
  },
  {
    id: 'tm-r33',
    title: 'The Unexpected Bouquet',
    wording:
      'Arrange 3–5 completely non-floral household items (spoons, pens, rolled socks, whisks) into a romantic bouquet and present it dramatically to the Taskmaster. Most romantic bouquet wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Judge floral balance, wrapping flair, and knelt-on-one-knee theatricality.',
  },
  {
    id: 'tm-r34',
    title: 'The Exact Color Match',
    wording:
      'Find a household object whose color matches the Taskmaster’s shirt (or marker color) as eerily closely as humanly possible. Closest color match wins.',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Hold every contender right up against the swatch under good light!',
    isLiveFinal: true,
  },
  {
    id: 'tm-r35',
    title: 'The Cheeky Room Remix',
    wording:
      'While the Taskmaster hides their eyes, secretly alter or swap ONE harmless visible detail in the room. Boldest change that escapes detection for 15 seconds after eyes open wins!',
    timeSeconds: 60,
    mode: 'roaming',
    judgeTip:
      'Keep it subtle yet cheeky (swapping two cushions, rotating a lamp, wearing someone’s scarf).',
  },
  {
    id: 'tm-r36',
    title: 'The Grand Finale Trophy',
    wording:
      'Assemble a magnificent makeshift Episode Champion Trophy out of safe household objects and place it on a whiteboard pedestal. Most glorious trophy wins!',
    timeSeconds: 180,
    mode: 'roaming',
    judgeTip:
      'An iconic Taskmaster finale task — reward golden shimmer, height, and comedic grandeur!',
    isLiveFinal: true,
  },
  {
    id: 'tm-r37',
    title: 'The Non-Edible Gourmet Sandwich',
    wording:
      'Assemble the most appetizing-looking multi-layered gourmet sandwich using strictly NON-EDIBLE household objects (coasters, folded towels, sponges, notebooks). Most mouthwatering fake sandwich wins.',
    timeSeconds: 120,
    mode: 'roaming',
    judgeTip:
      'Bonus points for realistic condiment layers and presenting it on a whiteboard like a Michelin chef.',
  },
  {
    id: 'tm-r38',
    title: 'The Surprising Mug',
    wording:
      'Fetch an empty mug and place inside it the single most surprising household object that fits completely below the rim. Most astonishing mug contents win!',
    timeSeconds: 90,
    mode: 'roaming',
    judgeTip:
      'Verify nothing pokes above the rim! Reward clever, unexpected reveals.',
    isLiveFinal: true,
  },
];

export const SEATED_TASKS = TASKMASTER_TASKS.filter((t) => t.mode === 'seated');
export const ROAMING_TASKS = TASKMASTER_TASKS.filter((t) => t.mode === 'roaming');
export const LIVE_FINAL_TASKS = TASKMASTER_TASKS.filter((t) => Boolean(t.isLiveFinal));
