/**
 * Curated named stops for itinerary drafts (Pakistan-focused).
 * Used by heuristic generator and as required anchors for the LLM.
 * Fuzzy-match on destination + optional map label.
 */

const DEFAULT = {
  label: "Pakistan (general)",
  attractions: [
    "main city bazaar",
    "a well-known local viewpoint (ask your host)",
    "central mosque or heritage walk",
  ],
  dining: [
    "a busy local dhaba or family restaurant",
    "the main food street or evening market",
  ],
  neighborhoods: ["city center", "old town quarter"],
  indoorRainy: [
    "nearest museum or gallery",
    "covered bazaar / mall",
    "hotel-based planning and rest",
  ],
  morningNote:
    "Confirm the exact viewpoint or trailhead name with your hotel before leaving.",
};

const TABLE = [
  {
    test: (s) => /\blahore\b/i.test(s),
    data: {
      label: "Lahore",
      attractions: [
        "Badshahi Mosque",
        "Lahore Fort & Sheesh Mahal",
        "Wazir Khan Mosque",
        "Shalimar Gardens",
        "Minar-e-Pakistan & Greater Iqbal Park",
        "Lahore Museum",
        "Delhi Gate heritage walk",
      ],
      dining: [
        "Gawalmandi / Fort Road Food Street",
        "Lakshmi Chowk karahi strip (e.g. Butt Karahi — verify)",
        "Liberty Market snacks",
        "M.M. Alam Road / Gulberg dining",
        "Anarkali Bazaar chaat and sweets",
      ],
      neighborhoods: ["Walled City (Old Lahore)", "Gulberg", "Shahdara (for gardens)"],
      indoorRainy: [
        "Lahore Museum",
        "Wazir Khan Mosque (covered areas) and Old City covered lanes",
        "Packages Mall / Emporium Mall (modern backup)",
      ],
      morningNote:
        "Old City gates are congested—prefer early starts for Badshahi Mosque and the Fort.",
    },
  },
  {
    test: (s) => /\bkarachi\b/i.test(s),
    data: {
      label: "Karachi",
      attractions: [
        "Mazar-e-Quaid",
        "Mohatta Palace Museum",
        "Clifton / Sea View promenade",
        "Frere Hall",
        "Empress Market (Saddar)",
        "Port Grand (evening)",
      ],
      dining: [
        "Burns Road food strip",
        "Do Darya (seafood — evening)",
        "Saddar kebab and bun kebab stalls",
        "Boat Basin restaurants",
      ],
      neighborhoods: ["Clifton", "Saddar", "Defence / Seaview"],
      indoorRainy: ["Mohatta Palace Museum", "Empress Market (covered sections)", "Dolmen Mall Clifton"],
      morningNote: "Coastal haze or heat—schedule Sea View walks for late afternoon when cooler.",
    },
  },
  {
    test: (s) => /\bislamabad\b|\brawalpindi\b|\bpindi\b/i.test(s),
    data: {
      label: "Islamabad–Rawalpindi",
      attractions: [
        "Faisal Mosque",
        "Pakistan Monument & Heritage Museum",
        "Daman-e-Koh viewpoint",
        "Margalla Hills Trail 3 (or Trail 5)",
        "Lok Virsa Museum",
        "Saidpur Village",
      ],
      dining: [
        "Saidpur Village restaurants",
        "F-6 / F-7 Markaz cafés",
        "Monal Restaurant (Margalla — verify hours/reservations)",
        "Pindi Food Street (Rawalpindi)",
      ],
      neighborhoods: ["F-6/F-7", "Blue Area", "Saidpur"],
      indoorRainy: ["Lok Virsa Museum", "Pakistan Monument museum wing", "Centaurus Mall"],
      morningNote: "Weekend traffic to Daman-e-Koh is heavy—go early or late afternoon.",
    },
  },
  {
    test: (s) => /\bhunza\b|\bkarimabad\b|\bgilgit\b/i.test(s),
    data: {
      label: "Gilgit-Baltistan (Hunza/Gilgit)",
      attractions: [
        "Baltit Fort (Karimabad)",
        "Altit Fort",
        "Eagle's Nest viewpoint",
        "Attabad Lake (day outing)",
        "Passu Cones viewpoint",
        "Khunjerab Pass day trip (if season/permits allow — verify)",
      ],
      dining: [
        "Karimabad cafés with terrace views",
        "Local chapshuro / Hunza bread at family hotels",
        "Gilgit city bazaar for dry fruit and snacks",
      ],
      neighborhoods: ["Karimabad", "Aliabad", "Gilgit city"],
      morningNote: "High passes need daylight buffers—avoid late departures for lake day trips.",
    },
  },
  {
    test: (s) => /\bskardu\b|\bshigar\b|\bkachura\b/i.test(s),
    data: {
      label: "Skardu",
      attractions: [
        "Shangrila Resort (Lower Kachura Lake)",
        "Upper Kachura Lake",
        "Shigar Fort",
        "Satpara Lake",
        "Deosai Plains (seasonal day trip — verify NOC/weather)",
        "Kharpocho Fort viewpoint",
      ],
      dining: [
        "Skardu city bazaar restaurants",
        "Lakeside cafés at Shangrila",
        "Local trout (verify sourcing)",
      ],
      neighborhoods: ["Skardu town", "Shigar valley"],
      morningNote: "Lake roads can be slow—jeep timing matters; confirm with driver the night before.",
    },
  },
  {
    test: (s) => /\bnaran\b|\bkaghan\b|\bshogran\b|\bsaif-?ul-?malook\b/i.test(s),
    data: {
      label: "Naran–Kaghan",
      attractions: [
        "Saif-ul-Malook Lake (jeep from Naran — book slot)",
        "Lulusar Lake (en route)",
        "Babusar Top (seasonal — verify road status)",
        "Naran main bazaar walk",
        "Shogran / Siri Paye (if itinerary allows)",
      ],
      dining: [
        "Naran bazaar trout restaurants",
        "Roadside dhabas at Batakundi",
      ],
      neighborhoods: ["Naran town", "Batakundi"],
      morningNote: "Jeep queues to Saif-ul-Malook are longest mid-morning—earlier starts help.",
    },
  },
  {
    test: (s) => /\bfairy meadows\b|\btattu\b|\braikot\b|\bnanga parbat\b/i.test(s),
    data: {
      label: "Fairy Meadows",
      attractions: [
        "Raikot Bridge jeep pickup point",
        "Tattu village (trek start)",
        "Fairy Meadows meadow & Nanga Parbat viewpoint",
        "Beyal Camp viewpoint (if acclimatized)",
      ],
      dining: [
        "Guesthouse meals at Fairy Meadows (book full board)",
        "Limited—carry snacks for trek day",
      ],
      neighborhoods: ["Fairy Meadows", "Tattu"],
      morningNote: "Trek timing is fixed by daylight—confirm jeep and guide the previous evening.",
    },
  },
  {
    test: (s) => /\bmurree\b|\bgalyat\b|\bnathiagali\b/i.test(s),
    data: {
      label: "Murree–Galyat",
      attractions: [
        "Mall Road Murree",
        "Pindi Point / Kashmir Point",
        "Patriata Chairlift (New Murree)",
        "Nathia Gali tracks",
        "Ayubia Pipeline Track",
      ],
      dining: [
        "Mall Road cafés",
        "Nathia Gali local trout",
      ],
      neighborhoods: ["Murree", "Nathia Gali", "Ayubia"],
      morningNote: "Weekend traffic on Mall Road is extreme—visit viewpoints on weekdays if possible.",
    },
  },
  {
    test: (s) => /\bpeshawar\b/i.test(s),
    data: {
      label: "Peshawar",
      attractions: [
        "Qissa Khwani Bazaar",
        "Mohabbat Khan Mosque",
        "Peshawar Museum",
        "Sethi House",
        "Fort Bala Hisar (exterior / surroundings)",
      ],
      dining: [
        "Charsi Tikka Namak Mandi",
        "Qissa Khwani chapli kebab stalls",
        "Old City sweets",
      ],
      neighborhoods: ["Old City", "Saddar"],
      morningNote: "Old City walking is best in cooler morning hours.",
    },
  },
  {
    test: (s) => /\bmultan\b/i.test(s),
    data: {
      label: "Multan",
      attractions: [
        "Shah Rukn-e-Alam shrine",
        "Multan Fort area",
        "Hussain Agahi Bazaar",
        "Ghanta Ghar clock tower surrounds",
      ],
      dining: [
        "Sohni Sweets (local sohan halwa)",
        "Hussain Agahi multani pulao / sajji spots",
      ],
      neighborhoods: ["Old Multan", "Cantt"],
      morningNote: "Midday heat is intense—front-load monuments before noon.",
    },
  },
];

function normalize(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @param {string} destination
 * @param {string} region
 * @param {string} [label] Mapbox label e.g. "Lahore, Punjab, Pakistan"
 * @returns {typeof DEFAULT & { label: string }}
 */
function getDestinationAnchors(destination, region, label) {
  const haystack = normalize(`${destination} ${region} ${label || ""}`);
  for (const entry of TABLE) {
    if (entry.test(haystack)) {
      const d = entry.data;
      return {
        ...DEFAULT,
        ...d,
        indoorRainy: d.indoorRainy || DEFAULT.indoorRainy,
      };
    }
  }
  return { ...DEFAULT };
}

/**
 * @param {string[]} list
 * @param {number} dayIndex 0-based
 */
function pickCycle(list, dayIndex) {
  if (!list.length) {
    return "";
  }
  return list[dayIndex % list.length];
}

module.exports = {
  getDestinationAnchors,
  pickCycle,
};
