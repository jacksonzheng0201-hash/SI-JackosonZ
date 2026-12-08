export const goalArticles = {
  litter: ['little-cleanup', 'bag-comeback', 'leftover-remix'],
  materials: ['bag-comeback', 'little-cleanup', 'leftover-remix'],
  food: ['leftover-remix', 'bag-comeback', 'little-cleanup'],
  electricity: ['leftover-remix', 'little-cleanup', 'bag-comeback'],
  prevention: ['bag-comeback', 'little-cleanup', 'leftover-remix'],
};

export function featuredArticle(goalKind) {
  return goalArticles[goalKind]?.[0] || 'bag-comeback';
}

export const articles = [
  {
    id: 'bag-comeback', category: 'REUSE & REPEAT', title: 'Give your bag a comeback',
    preview: 'The next small win might already be in your cupboard.',
    color: 'sage', emoji: '🛍️',
    cover: { image: './images/bag-2.jpg', alt: 'At the market, a child and an adult fill a reusable green bag with vegetables and bread.' },
    paragraphs: [
      'Your everyday bag can have another adventure. Before you head out with your family, check whether a bag you already own can do the job. A small habit starts with remembering one thing.',
      'Here is why paying attention matters: EPA reports that only 8.7% of U.S. plastic municipal waste was recycled in 2018. That figure is for all plastic in this waste category, not just bags. It does not mean the rest ended up in the ocean.',
      'Reusing and recycling are different steps. Reuse a suitable bag when you can. When a plastic bag is worn out, check your local rules: it usually does not belong in an ordinary curbside recycling bin. Some accepted bags go to a store drop-off instead.',
    ],
    action: 'Try this: put one reusable bag where your family will remember it before a trip. Log a reuse only after you actually use it again.',
    source: { title: 'EPA · Plastics: Material-Specific Data (2018)', url: 'https://www.epa.gov/facts-and-figures-about-materials-waste-and-recycling/plastics-material-specific-data' },
    question: 'How can I build a habit of reusing bags for my goal?',
  },
  {
    id: 'leftover-remix', category: 'LESS WASTE, MORE POSSIBILITY', title: 'The great leftover remix',
    preview: 'Before you buy more, discover what your kitchen already has.',
    color: 'peach', emoji: '🥗',
    cover: { image: './images/lunch-2.jpg', alt: 'An adult fills a turquoise lunch box with rice and vegetables while a child helps plan lunch.' },
    paragraphs: [
      'A little planning can give food a second chance to become a meal—not trash. You do not need a perfect kitchen or an expensive recipe. Start by looking at what is already there with a trusted adult.',
      'EPA recommends checking your refrigerator, freezer, and pantry before shopping. Plan meals around food that needs using, then write a shopping list with the quantities you need. This can help avoid buying food you will not use.',
      'Leftovers can become part of a new meal. Ask an adult what has been stored safely and what fits your family’s needs. Never taste food to check whether it is safe, and do not eat food that might be spoiled just to earn progress.',
    ],
    action: 'Try this: plan one meal with an adult using safe food you already have. Count a portion only when you actually use it instead of wasting it.',
    source: { title: 'EPA · Preventing Wasted Food at Home', url: 'https://www.epa.gov/recycle/preventing-wasted-food-home' },
    question: 'How can I plan a meal to waste less food for my goal?',
  },
  {
    id: 'little-cleanup', category: 'SMALL STEPS, REAL CARE', title: 'Be a good neighbor to wildlife',
    preview: 'A safer, cleaner space begins with one careful action.',
    color: 'sand', emoji: '🐦',
    cover: { image: './images/litter-2.jpg', alt: 'With an adult holding a bag, a child uses gloves and a litter grabber to collect a bottle.' },
    paragraphs: [
      'You share the world with birds, fish, and many other animals. Caring for the places around you is one way to be a good neighbor. You do not have to clean a whole park to begin.',
      'NOAA explains that animals can mistake plastic for food. Eating it can cause injuries and block their digestive systems. Many plastics break into smaller pieces that animals can swallow, so litter matters even when it is small.',
      'A cleanup should protect you, too. Go with a trusted adult, follow their safety guidance, and leave broken glass, needles, batteries, chemicals, and unknown trash alone. Do not enter water, roads, private land, or isolated places to reach an item.',
    ],
    action: 'Try this: ask an adult to help choose a safe, small cleanup area. Collect only ordinary safe litter, follow local disposal rules, and wash your hands afterward.',
    source: { title: 'NOAA · Ingestion: When Animals Eat Marine Debris', url: 'https://marinedebris.noaa.gov/why-marine-debris-problem/ingestion' },
    question: 'What is one safe way to collect litter for my goal?',
  },
];

export const comics = [
  {
    id: 'bag-comeback-comic', issue: '01', title: 'The Bag That Came Back',
    teaser: 'One bag. Lots of adventures!', price: 4, color: 'sage',
    panels: [
      { title: 'Find your bag', image: './images/bag-1.jpg', alt: 'A child and an adult find a green cloth bag in a cupboard.', text: 'Sam found a sturdy bag tucked away at home. “One more trip?” Sam asked. A trusted adult helped check that it was still clean and strong.' },
      { title: 'Use it again!', image: './images/bag-2.jpg', alt: 'At the market, a child and an adult fill the same green bag with vegetables and bread.', text: 'Using something again can mean fewer new bags are needed. EPA reports that only 8.7% of U.S. plastic municipal waste was recycled in 2018, so keeping a suitable bag in use is one small helpful habit.' },
      { title: 'Ready for next time', image: './images/bag-3.jpg', alt: 'The child hangs the empty bag by the door, ready for another trip with an adult.', text: 'The bag came back from the shop. Sam put it by the door for next time. Worn-out plastic bags need special drop-off or local disposal—not usually the ordinary recycling bin.' },
    ],
    action: 'Try this: with an adult, choose one bag you already own and keep it ready for the next trip.',
    source: { title: 'EPA · Plastics: Material-Specific Data (2018)', url: 'https://www.epa.gov/facts-and-figures-about-materials-waste-and-recycling/plastics-material-specific-data' },
  },
  {
    id: 'leftover-rescue-comic', issue: '02', title: 'The Lunch-Box Rescue',
    teaser: 'Good food becomes a yummy lunch.', price: 5, color: 'peach',
    panels: [
      { title: 'Check with an adult', image: './images/lunch-1.jpg', alt: 'An adult checks a closed food container from the fridge while a child watches.', text: 'Riley opened the fridge and found food that needed using. Instead of buying more right away, Riley asked a trusted adult what was still safe.' },
      { title: 'Make lunch together', image: './images/lunch-2.jpg', alt: 'An adult fills a turquoise lunch box with rice and vegetables while a child helps plan lunch.', text: 'Growing, moving, and preparing food takes resources. EPA recommends checking what you already have before shopping and planning meals around food that needs using.' },
      { title: 'Enjoy your lunch!', image: './images/lunch-3.jpg', alt: 'The child enjoys the prepared lunch beside an adult instead of letting good food go to waste.', text: 'Together they planned one meal and wrote down only what was missing. Riley never tasted food to test it and left any unsure food for an adult to handle.' },
    ],
    action: 'Try this: ask an adult to help plan one safe meal around food you already have.',
    source: { title: 'EPA · Preventing Wasted Food at Home', url: 'https://www.epa.gov/recycle/preventing-wasted-food-home' },
  },
  {
    id: 'litter-detective-comic', issue: '03', title: 'The Litter Detective',
    teaser: 'Team up to keep the park clean.', price: 6, color: 'sand',
    panels: [
      { title: 'Spot litter? Ask an adult', image: './images/litter-1.jpg', alt: 'On a safe park path, a child points out an empty bottle to the adult beside them.', text: 'Avery spotted an ordinary bottle on a safe path. Avery left sharp or unknown objects alone and asked a trusted adult to help with the cleanup.' },
      { title: 'Clean up together', image: './images/litter-2.jpg', alt: 'With an adult holding the bag, a child uses gloves and a litter grabber to collect the bottle.', text: 'NOAA explains that animals can mistake plastic for food. Eating it can injure them or block their digestive systems. Small pieces can matter, too.' },
      { title: 'A cleaner home for wildlife', image: './images/litter-3.jpg', alt: 'The child and adult wave to a bird from a distance beside the now-clean park path.', text: 'The bottle went to the right bin, and Avery washed up. The detective’s best tool was not a gadget. It was stopping, staying safe, and asking for help.' },
    ],
    action: 'Try this: with an adult, choose a safe cleanup spot and leave dangerous or unknown trash alone.',
    source: { title: 'NOAA · Ingestion: When Animals Eat Marine Debris', url: 'https://marinedebris.noaa.gov/why-marine-debris-problem/ingestion' },
  },
  {
    id: 'water-wise-comic', issue: '04', title: 'The Tap Takes a Break',
    teaser: 'Brush, pause, and let the tap rest!', price: 4, color: 'sage',
    panels: [
      { title: 'Ready to brush', image: './images/water-1.svg', alt: 'A child with a bun holds a toothbrush beside a running bathroom tap and reaches for the handle.', text: 'Mia had a toothbrush ready. The tap was still running. “You can take a break while I brush!”' },
      { title: 'Off while brushing', image: './images/water-2.svg', alt: 'Mia brushes with a peach toothbrush beside the closed tap; no water is running into the sink.', text: 'Click! Mia turned the tap off and kept brushing. EPA WaterSense recommends turning off the tap while brushing teeth.' },
      { title: 'Clean teeth, same care', image: './images/water-3.svg', alt: 'Mia smiles with a rinsing cup beside the closed tap, with the toothbrush back in its holder.', text: 'Mia used water when needed, then left the tap off. Saving water never means skipping or rushing handwashing with soap and water.' },
    ],
    action: 'Try this: turn off the tap while brushing, but wash your hands as usual. Ask an adult about leaks; never try plumbing repairs. This is a habit, not a new measurable goal: do not log guessed litres or kWh.',
    source: { title: 'EPA WaterSense · Start Saving', url: 'https://www.epa.gov/watersense/start-saving' },
  },
  {
    id: 'toy-repair-comic', issue: '05', title: 'One More Ride',
    teaser: 'A little toy gets another adventure.', price: 5, color: 'peach',
    panels: [
      { title: 'Park it and ask', image: './images/repair-1.svg', alt: 'A child points to a wooden toy truck and its detached wheel on a table while an adult checks it.', text: 'Noor parked the wooden truck. A wheel had come loose! “Can it play again?” Noor asked an adult and left the loose part alone.' },
      { title: 'Grown-up repair time', image: './images/repair-2.svg', alt: 'An adult uses a screwdriver to secure the wooden truck wheel while Noor watches with hands away from the tool.', text: 'The adult handled the tools and fixed the non-electric toy. Noor watched. EPA recommends maintaining and repairing things so they need replacing less often.' },
      { title: 'Safe, then roll!', image: './images/repair-3.svg', alt: 'After the repair, Noor rolls the truck along a play mat while the adult smiles and gives a thumbs-up.', text: 'The adult checked the truck and said it was safe. Noor rolled it along a pretend road. Now the same toy was really being used again!' },
    ],
    action: 'Try this: ask an adult to check a non-electric toy. Leave tools, batteries, sharp broken toys and repairs to adults; never try electrical repairs. Count a reuse only after an adult approves the safe repair and you actually play with the toy again.',
    source: { title: 'EPA · Reducing and Reusing Basics (2016 archive)', url: 'https://19january2017snapshot.epa.gov/recycle/reducing-and-reusing-basics_.html' },
  },
  {
    id: 'school-reuse-comic', issue: '06', title: 'The Pencil-Case Comeback',
    teaser: 'Old supplies, brand-new ideas!', price: 4, color: 'sand',
    panels: [
      { title: 'Look before buying', image: './images/school-1.svg', alt: 'A curly-haired child opens a cupboard and finds a sage pencil case, a peach notebook and colourful crayons.', text: 'Before shopping, Kit looked in the cupboard. A pencil case, crayons and a notebook were waiting. “What can I use again?”' },
      { title: 'Sort a little treasure', image: './images/school-2.svg', alt: 'Kit sorts crayons beside the open pencil case and a notebook with a blank page, all without name labels.', text: 'The crayons still coloured, and the notebook had blank pages. EPA suggests checking old school supplies because many can be reused or recycled.' },
      { title: 'Make something new', image: './images/school-3.svg', alt: 'Kit draws a green leaf on a spare notebook page with a reused crayon, beside the same pencil case and a plain backpack.', text: 'Kit drew a leaf on a spare page and packed the same pencil case. A new idea did not need all-new supplies!' },
    ],
    action: 'Try this: choose safe supplies you already own and use them again before buying more. Count reuse only after actual use. Keep names, school details and other personal information out of photos or posts.',
    source: { title: 'EPA · What You Can Do', url: 'https://www.epa.gov/recycle/what-you-can-do' },
  },
];
