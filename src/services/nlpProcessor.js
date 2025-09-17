const logger = require("../utils/logger");

// Intent patterns for natural language processing
const intentPatterns = {
  CLOSE_STORE: [
    // Time-based closure patterns with numeric duration
    /close.*?(takeaway|store|shop|restaurant).*?(\d+)\s*(min|minutes|hrs|hours)/i,
    /shut.*?(down|off).*?(\d+)\s*(min|minutes|hrs|hours)/i,
    /temporarily.*?close.*?(\d+)\s*(min|minutes|hrs|hours)/i,
    /close.*?for.*?(\d+)\s*(min|minutes|hrs|hours)/i,

    // Time-based closure patterns with text numbers
    /close.*?(takeaway|store|shop|restaurant).*?(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s*(min|minutes|hrs|hours|hour)/i,
    /shut.*?(down|off).*?(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s*(min|minutes|hrs|hours|hour)/i,
    /temporarily.*?close.*?(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s*(min|minutes|hrs|hours|hour)/i,
    /close.*?for.*?(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s*(min|minutes|hrs|hours|hour)/i,

    // Simple closure patterns without time duration
    /^close\s+(takeaway|store|shop|restaurant)$/i,
    /^close\s+the\s+(takeaway|store|shop|restaurant)$/i,
    /^shut\s+(down|off)\s+(takeaway|store|shop|restaurant)$/i,
    /^temporarily\s+close\s+(takeaway|store|shop|restaurant)$/i,
  ],

  UPDATE_MINIMUM_ORDER: [
    /change.*?minimum.*?order.*?(\d+)/i,
    /update.*?minimum.*?delivery.*?(\d+)/i,
    /set.*?minimum.*?order.*?(\d+)/i,
    /minimum.*?order.*?(\d+)/i,
    /min.*?order.*?(\d+)/i,
  ],

  UPDATE_STORE_HOURS: [
    /change.*?hours.*?(\d{1,2}):(\d{2}).*?(\d{1,2}):(\d{2})/i,
    /set.*?opening.*?(\d{1,2}):(\d{2})/i,
    /set.*?closing.*?(\d{1,2}):(\d{2})/i,
    /open.*?(\d{1,2}):(\d{2}).*?close.*?(\d{1,2}):(\d{2})/i,
    /hours.*?(\d{1,2}):(\d{2}).*?(\d{1,2}):(\d{2})/i,
  ],

  TOGGLE_SERVICE: [
    /(enable|disable).*?(collection|delivery|takeaway|reservation|loyalty|preorder|pre.?order|group.?order)/i,
    /turn\s+(on|off).*?(collection|delivery|takeaway|reservation|loyalty|preorder|pre.?order|group.?order)/i,
    /(start|stop).*?(collection|delivery|reservation|loyalty|preorder|pre.?order|group.?order)/i,
    /(activate|deactivate).*?(collection|delivery|reservation|loyalty|preorder|pre.?order|group.?order)/i,
    // Fuzzy patterns for common misspellings
    /(enabel|enabl|disbale|disabel|diable).*?(collection|delivery|takeaway|reservation|loyalty|preorder|pre.?order|group.?order|grup.?order|gropu.?order)/i,
    /(enable|disable|enabel|enabl|disbale|disabel|diable).*?(grup.?order|gropu.?order)/i,
  ],

  GET_STATUS: [
    /status/i,
    /current.*?(config|settings)/i,
    /show.*?store.*?(info|details)/i,
    /what.*?(open|closed|available)/i,
    /store.*?info/i,
    /check.*?status/i,
  ],

  REOPEN_STORE: [
    /reopen/i,
    /open.*?(takeaway|store|shop|restaurant)/i,
    /resume.*?operations/i,
    /start.*?taking.*?orders/i,
    /back.*?online/i,
    /activate.*?store/i,
  ],

  REVERT_TO_DEFAULT: [
    /revert.*?default/i,
    /reset.*?(default|original)/i,
    /restore.*?(default|original)/i,
    /back.*?default/i,
    /factory.*?reset/i,
    /default.*?settings/i,
    // Specific patterns for menu revert
    /revert.*?menu.*?(?:to\s+)?default/i,
    /reset.*?menu.*?(?:to\s+)?default/i,
    /restore.*?menu.*?(?:to\s+)?default/i,
    /menu.*?revert.*?default/i,
    /menu.*?reset.*?default/i,
    /menu.*?restore.*?default/i,
    // Specific patterns for store config revert
    /revert.*?store.*?config.*?(?:to\s+)?default/i,
    /reset.*?store.*?config.*?(?:to\s+)?default/i,
    /restore.*?store.*?config.*?(?:to\s+)?default/i,
    /store.*?config.*?revert.*?default/i,
    /store.*?config.*?reset.*?default/i,
    /store.*?config.*?restore.*?default/i,
    /revert.*?store.*?(?:to\s+)?default/i,
    /reset.*?store.*?(?:to\s+)?default/i,
    /restore.*?store.*?(?:to\s+)?default/i,
  ],

  HELP: [/help/i, /commands/i, /what.*?can.*?do/i, /how.*?use/i, /start/i],

  UPDATE_WELCOME_MESSAGE: [
    /change.*?welcome.*?message.*?"(.+?)"/i,
    /set.*?welcome.*?message.*?"(.+?)"/i,
    /update.*?welcome.*?"(.+?)"/i,
    /welcome.*?message.*?"(.+?)"/i,
    /greeting.*?message.*?"(.+?)"/i,
    // AI-generated catchy messages
    /set.*?catchy.*?welcome.*?message.*?with\s+(.+)/i,
    /generate.*?welcome.*?message.*?with\s+(.+)/i,
    /create.*?catchy.*?welcome.*?for\s+(.+)/i,
    /make.*?welcome.*?message.*?about\s+(.+)/i,
    /catchy.*?welcome.*?message.*?(.+)/i,
  ],

  UPDATE_GIFT_CARD: [
    /(enable|disable).*?gift.*?card/i,
    /turn\s+(on|off).*?gift.*?card/i,
    /(activate|deactivate).*?gift.*?card/i,
    /gift.*?card.*?(min|minimum).*?(\d+)/i,
    /gift.*?card.*?(max|maximum).*?(\d+)/i,
    /gift.*?card.*?(\d+).*?(\d+)/i,
  ],

  UPDATE_LOYALTY_POINTS: [
    /(enable|disable).*?loyalty.*?points/i,
    /turn\s+(on|off).*?loyalty.*?points/i,
    /(activate|deactivate).*?loyalty/i,
    /loyalty.*?points.*?(on|off|enable|disable)/i,
    /(start|stop).*?loyalty.*?program/i,
  ],

  // Menu Management Patterns
  ADD_MENU_ITEM: [
    /add.*?menu.*?item.*?"(.+?)"/i,
    /add.*?item.*?"(.+?)"/i,
    /create.*?menu.*?item.*?"(.+?)"/i,
    /new.*?menu.*?item.*?"(.+?)"/i,
    /add.*?"(.+?)".*?to.*?menu/i,
    /add.*?"(.+?)".*?price.*?(\d+(?:\.\d{2})?)/i,
  ],

  UPDATE_MENU_ITEM: [
    /update.*?menu.*?item.*?"(.+?)"/i,
    /change.*?item.*?"(.+?)"/i,
    /modify.*?menu.*?item.*?"(.+?)"/i,
    /edit.*?item.*?"(.+?)"/i,
    /update.*?menu.*?item.*?"(.+?)".*?price.*?(\d+(?:\.\d{2})?)/i, // More specific - requires "menu item"
  ],

  REMOVE_MENU_ITEM: [
    /remove.*?menu.*?item.*?"(.+?)"/i,
    /delete.*?item.*?"(.+?)"/i,
    /remove.*?"(.+?)".*?from.*?menu/i,
    /delete.*?"(.+?)".*?from.*?menu/i,
    /take.*?off.*?menu.*?"(.+?)"/i,
  ],

  TOGGLE_MENU_ITEM: [
    // Standard patterns with exact spelling
    /(enable|disable).*?item.*?"(.+?)"/i, // Requires "item" keyword with quotes
    /(enable|disable).*?item\s+(.+)/i, // Requires "item" keyword without quotes
    /turn\s+(on|off).*?item.*?"(.+?)"/i,
    /turn\s+(on|off).*?item\s+(.+)/i,
    /(available|unavailable).*?item.*?"(.+?)"/i,
    /(available|unavailable).*?item\s+(.+)/i,
    /make.*?item.*?"(.+?)".*?(available|unavailable)/i,
    /make.*?item\s+(.+?)\s+(available|unavailable)/i,

    // Fuzzy matching patterns for common misspellings
    // "item" variations: itemp, itme, itm, ite, tem
    /(enable|disable|disabel|disbale|diable).*?(itemp|itme|itm|ite|tem).*?"(.+?)"/i,
    /(enable|disable|disabel|disbale|diable).*?(itemp|itme|itm|ite|tem)\s+(.+)/i,
    /turn\s+(on|off).*?(itemp|itme|itm|ite|tem).*?"(.+?)"/i,
    /turn\s+(on|off).*?(itemp|itme|itm|ite|tem)\s+(.+)/i,

    // Patterns without "item" keyword for convenience (lower confidence)
    /(disable|disabel|disbale|diable)\s+([a-zA-Z\s]+(?:biryani|curry|pizza|burger|drink|tea|coffee|chicken|mutton|fish|rice|naan))/i,
    /(enable|enabel|enabl)\s+([a-zA-Z\s]+(?:biryani|curry|pizza|burger|drink|tea|coffee|chicken|mutton|fish|rice|naan))/i,
  ],

  TOGGLE_MENU_CATEGORY: [
    // High confidence patterns with explicit keywords - original order
    /(enable|disable).*?(category|cat).*?"(.+?)"/i, // Requires "category" or "cat" keyword with quotes
    /(enable|disable).*?(category|cat)\s+(.+)/i, // Requires "category" or "cat" keyword without quotes
    /turn\s+(on|off).*?(category|cat).*?"(.+?)"/i,
    /turn\s+(on|off).*?(category|cat)\s+(.+)/i,
    /make.*?(category|cat).*?"(.+?)".*?(available|unavailable)/i,
    /make.*?(category|cat)\s+(.+?)\s+(available|unavailable)/i,

    // High confidence patterns with explicit keywords - reverse order (category name first)
    /(enable|disable)\s+(.+?)\s+(category|cat)$/i, // "disable drinks category"
    /(enable|disable)\s+(.+?)\s+(category|cat)\s*$/i, // with optional whitespace
    /turn\s+(on|off)\s+(.+?)\s+(category|cat)$/i, // "turn off drinks category"
    /make\s+(.+?)\s+(category|cat)\s+(available|unavailable)/i, // "make drinks category unavailable"

    // Medium confidence patterns for known categories with fuzzy matching
    // Drinks category variations
    /(enable|disable)\s+(drinks?|beverages?|beverage|drink|drings|bevs?)\s*$/i,
    /turn\s+(on|off)\s+(drinks?|beverages?|beverage|drink|drings|bevs?)\s*$/i,

    // Chips category variations
    /(enable|disable)\s+(chips?|chip|crisps?|crisp|snacks?|snack)\s*$/i,
    /turn\s+(on|off)\s+(chips?|chip|crisps?|crisp|snacks?|snack)\s*$/i,

    // Biryani category variations
    /(enable|disable)\s+(biryani|biriyani|biriani|briyani|rice|rices?)\s*$/i,
    /turn\s+(on|off)\s+(biryani|biriyani|biriani|briyani|rice|rices?)\s*$/i,

    // Generic patterns for other potential categories
    /(enable|disable)\s+(food|foods?|main|mains|desserts?|appetizers?|sides?|starters?|pizza|pizzas?|burgers?|burger|salads?|salad|sandwiches?|sandwich)\s*$/i,
    /turn\s+(on|off)\s+(food|foods?|main|mains|desserts?|appetizers?|sides?|starters?|pizza|pizzas?|burgers?|burger|salads?|salad|sandwiches?|sandwich)\s*$/i,
  ],

  TOGGLE_MENU_SUBCATEGORY: [
    /(enable|disable).*?subcategory.*?"?(.+?)"?/i,
    /(enable|disable).*?"?(.+?)"?.*?subcategory/i,
    /turn\s+(on|off).*?subcategory.*?"?(.+?)"?/i,
    /turn\s+(on|off).*?"?(.+?)"?.*?subcategory/i,
    /make.*?subcategory.*?"?(.+?)"?.*?(available|unavailable)/i,
    /make.*?"?(.+?)"?.*?subcategory.*?(available|unavailable)/i,
  ],

  UPDATE_ITEM_PRICE: [
    /update.*?price.*?"(.+?)".*?(\d+(?:\.\d{2})?)/i,
    /change.*?price.*?"(.+?)".*?(\d+(?:\.\d{2})?)/i,
    /set.*?price.*?"(.+?)".*?(\d+(?:\.\d{2})?)/i,
    /"(.+?)".*?price.*?(\d+(?:\.\d{2})?)/i,
    /price.*?"(.+?)".*?(\d+(?:\.\d{2})?)/i,
    // Support patterns without quotes - price comes first
    /update.*?(?:item\s+)?price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i,
    /change.*?(?:item\s+)?price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i,
    /set.*?(?:item\s+)?price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i,
    /price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i,
    // Support patterns without quotes - item name comes first
    /update.*?([a-zA-Z0-9\s]+?)\s+price\s+(\d+(?:\.\d{2})?)/i,
    /change.*?([a-zA-Z0-9\s]+?)\s+price\s+(\d+(?:\.\d{2})?)/i,
    /set.*?([a-zA-Z0-9\s]+?)\s+price\s+(\d+(?:\.\d{2})?)/i,
    // New patterns for "change X to Y" format
    /change\s+([a-zA-Z0-9\s]+?)\s+to\s+(\d+(?:\.\d{2})?)/i,
    /update\s+([a-zA-Z0-9\s]+?)\s+to\s+(\d+(?:\.\d{2})?)/i,
    /set\s+([a-zA-Z0-9\s]+?)\s+to\s+(\d+(?:\.\d{2})?)/i,
    // Pattern for "change X to Y $" or "change X to $ Y" format
    /change\s+([a-zA-Z0-9\s]+?)\s+to\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i,
    /update\s+([a-zA-Z0-9\s]+?)\s+to\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i,
    /set\s+([a-zA-Z0-9\s]+?)\s+to\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i,
  ],

  GET_MENU: [
    /show.*?menu/i,
    /display.*?menu/i,
    /get.*?menu/i,
    /menu.*?items/i,
    /list.*?menu/i,
    /view.*?menu/i,
  ],

  SEARCH_MENU: [
    /search.*?menu.*?"(.+?)"/i,
    /find.*?item.*?"(.+?)"/i,
    /look.*?for.*?"(.+?)"/i,
    /search.*?"(.+?)".*?menu/i,
  ],

  // Order Analytics Intents
  GET_MOST_ORDERED: [
    /most.*?ordered.*?items?/i,
    /popular.*?items?/i,
    /popular.*?products?/i,
    /top.*?selling.*?items?/i,
    /best.*?selling.*?items?/i,
    /which.*?item.*?ordered.*?most/i,
    /what.*?items?.*?popular/i,
    /show.*?popular.*?items?/i,
    /most.*?popular.*?items?/i,
    /top.*?items?/i,
    /bestseller/i,
    /best.*?seller/i,
  ],

  GET_SALES_SUMMARY: [
    /sales.*?summary/i,
    /^(?!.*(?:send|email|mail))(?!.*@).*sales.*?report/i, // Only match if no email keywords and no email address present
    /revenue.*?summary/i,
    /total.*?sales/i,
    /sales.*?statistics/i,
    /sales.*?data/i,
    /business.*?summary/i,
    /financial.*?summary/i,
    /earnings.*?report/i,
    /show.*?sales/i,
  ],

  GET_DAILY_TRENDS: [
    /daily.*?trends?/i,
    /daily.*?sales/i,
    /daily.*?orders?/i,
    /order.*?trends?/i,
    /trends?.*?orders?/i,
    /daily.*?performance/i,
    /day.*?by.*?day.*?sales/i,
    /weekly.*?trends?/i,
  ],

  GET_CUSTOMER_ANALYTICS: [
    /customer.*?analytics/i,
    /top.*?customers?/i,
    /best.*?customers?/i,
    /customer.*?summary/i,
    /customer.*?data/i,
    /loyal.*?customers?/i,
    /vip.*?customers?/i,
    /high.*?value.*?customers?/i,
    /customer.*?statistics/i,
  ],

  GET_PAYMENT_ANALYTICS: [
    /payment.*?analytics/i,
    /payment.*?methods?/i,
    /payment.*?summary/i,
    /payment.*?statistics/i,
    /payment.*?breakdown/i,
    /how.*?customers?.*?pay/i,
    /payment.*?trends?/i,
  ],

  SEARCH_ORDERS: [
    /search.*?orders?/i,
    /find.*?orders?/i,
    /look.*?for.*?orders?/i,
    /order.*?search/i,
    /orders?.*?containing/i,
    /orders?.*?with/i,
  ],

  // Email Sales Report Patterns
  EMAIL_SALES_REPORT: [
    /send.*?sales.*?report.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /email.*?sales.*?report.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /mail.*?sales.*?report.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /send.*?report.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /email.*?report.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /send.*?sales.*?summary.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /email.*?sales.*?summary.*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    // Patterns with time periods
    /send.*?sales.*?report.*?(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?).*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    /email.*?sales.*?report.*?(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?).*?(?:to\s+)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i,
    // Generic patterns (will prompt for email)
    /send.*?sales.*?report.*?(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?)/i,
    /email.*?sales.*?report.*?(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?)/i,
    /send.*?report.*?(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?)/i,
    /send.*?sales.*?report/i,
    /email.*?sales.*?report/i,
    /mail.*?sales.*?report/i,
  ],

  UPDATE_STORE_COLORS: [
    /update.*?store.*?colors?.*?primary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?.*?secondary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?/i,
    /change.*?store.*?colors?.*?primary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?.*?secondary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?/i,
    /set.*?store.*?colors?.*?primary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?.*?secondary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?/i,
    /store.*?colors?.*?primary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?.*?secondary.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?/i,
    /update.*?colors?.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?.*?"?([#]?[a-fA-F0-9]{6}|[a-zA-Z]+)"?/i,
  ],
};

class NLPProcessor {
  /**
   * Parse duration from text (returns minutes)
   */
  parseDuration(text) {
    // Text to number mapping
    const textNumbers = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
      fifteen: 15,
      twenty: 20,
      thirty: 30,
      forty: 40,
      fifty: 50,
      sixty: 60,
      ninety: 90,
    };

    const patterns = [
      // Numeric patterns
      { regex: /(\d+)\s*(min|minutes)/i, multiplier: 1 },
      { regex: /(\d+)\s*(hrs|hours|h)/i, multiplier: 60 },
      { regex: /(\d+\.?\d*)\s*(hrs|hours|h)/i, multiplier: 60 },

      // Text number patterns
      {
        regex:
          /(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s*(min|minutes)/i,
        multiplier: 1,
        isText: true,
      },
      {
        regex:
          /(one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|ninety)\s*(hrs|hours|hour|h)/i,
        multiplier: 60,
        isText: true,
      },
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern.regex);
      if (match) {
        if (pattern.isText) {
          const textNum = textNumbers[match[1].toLowerCase()];
          if (textNum) {
            return Math.round(textNum * pattern.multiplier);
          }
        } else {
          return Math.round(parseFloat(match[1]) * pattern.multiplier);
        }
      }
    }
    return null;
  }

  /**
   * Extract numeric values from text
   */
  extractNumbers(text) {
    const matches = text.match(/\d+\.?\d*/g);
    return matches ? matches.map((m) => parseFloat(m)) : [];
  }

  /**
   * Extract time format (HH:MM) from text
   */
  extractTimes(text) {
    const timePattern = /(\d{1,2}):(\d{2})/g;
    const times = [];
    let match;

    while ((match = timePattern.exec(text)) !== null) {
      const hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);

      if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
        times.push(
          `${hours.toString().padStart(2, "0")}:${minutes
            .toString()
            .padStart(2, "0")}`
        );
      }
    }

    return times;
  }

  /**
   * Extract service feature from text
   */
  extractServiceFeature(text) {
    const serviceMap = {
      collection: "collection",
      takeaway: "collection",
      delivery: "delivery",
      reservation: "reservation",
      reservations: "reservation",
      booking: "reservation",
      bookings: "reservation",
      loyalty: "loyalty",
      preorder: "preorder",
      "pre-order": "preorder",
      "pre order": "preorder",
      "group order": "grouporder",
      "group-order": "grouporder",
      grouporder: "grouporder",
      "group orders": "grouporder",
      "group ordering": "grouporder",
      // Common misspellings
      "grup order": "grouporder",
      "gropu order": "grouporder",
      "grup orders": "grouporder",
      "gropu orders": "grouporder",
    };

    const words = text.toLowerCase().split(/\s+/);
    for (const word of words) {
      if (serviceMap[word]) {
        return serviceMap[word];
      }
    }

    // Check for compound words and phrases
    const normalizedText = text.toLowerCase().replace(/[-\s]/g, "");
    if (normalizedText.includes("preorder")) {
      return "preorder";
    }
    if (
      normalizedText.includes("grouporder") ||
      normalizedText.includes("gruporder") ||
      normalizedText.includes("groupuorder")
    ) {
      return "grouporder";
    }

    // Check for two-word phrases (including misspellings)
    const lowerText = text.toLowerCase();
    if (
      lowerText.includes("group order") ||
      lowerText.includes("group orders") ||
      lowerText.includes("group ordering") ||
      lowerText.includes("grup order") ||
      lowerText.includes("gropu order") ||
      lowerText.includes("grup orders") ||
      lowerText.includes("gropu orders")
    ) {
      return "grouporder";
    }

    return null;
  }

  /**
   * Detect intent from user message
   */
  detectIntent(messageText) {
    const text = messageText.toLowerCase().trim();

    // Check each intent pattern
    for (const [intent, patterns] of Object.entries(intentPatterns)) {
      for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match) {
          return this.buildIntentMatch(intent, text, match);
        }
      }
    }

    // If no pattern matches, return unknown intent
    return {
      intent: "UNKNOWN",
      confidence: 0,
      parameters: {},
      originalText: messageText,
    };
  }

  /**
   * Build intent match object with extracted parameters
   */
  buildIntentMatch(intent, text, regexMatch) {
    const parameters = {};
    let confidence = 0.8; // Base confidence

    switch (intent) {
      case "CLOSE_STORE":
        const duration = this.parseDuration(text);
        if (duration) {
          parameters.durationMinutes = duration;
          parameters.reason = `${duration} ${
            duration === 1 ? "minute" : "minutes"
          }`;
          confidence = 0.9;
        } else {
          // No duration specified - indefinite closure
          parameters.reason = "indefinitely";
          confidence = 0.8;
        }

        // Extract custom reason if present (overrides default)
        const reasonMatch = text.match(
          /(?:because|reason|for)\s+(.+?)(?:\s+for\s+\d+|$)/i
        );
        if (reasonMatch) {
          parameters.reason = reasonMatch[1].trim();
        }
        break;

      case "UPDATE_MINIMUM_ORDER":
        const numbers = this.extractNumbers(text);
        if (numbers.length > 0) {
          parameters.minimumAmount = numbers[0];
          confidence = 0.9;
        }
        break;

      case "UPDATE_STORE_HOURS":
        const times = this.extractTimes(text);
        if (times.length >= 2) {
          parameters.openTime = times[0];
          parameters.closeTime = times[1];
          confidence = 0.95;
        } else if (times.length === 1) {
          // Try to determine if it's opening or closing time based on context
          if (text.includes("open") || text.includes("start")) {
            parameters.openTime = times[0];
          } else if (text.includes("close") || text.includes("end")) {
            parameters.closeTime = times[0];
          }
          confidence = 0.8;
        }
        break;

      case "TOGGLE_SERVICE":
        const feature = this.extractServiceFeature(text);
        if (feature) {
          parameters.feature = feature;

          // Determine if enabling or disabling (check longer words first to avoid substring matches)
          // Also check for common misspellings
          if (
            text.includes("deactivate") ||
            text.includes("disable") ||
            text.includes("disabel") ||
            text.includes("disbale") ||
            text.includes("diable") ||
            text.includes("turn off") ||
            text.includes("stop")
          ) {
            parameters.enabled = false;
          } else if (
            text.includes("enable") ||
            text.includes("enabel") ||
            text.includes("enabl") ||
            text.includes("turn on") ||
            text.includes("start") ||
            text.includes("activate")
          ) {
            parameters.enabled = true;
          }
          confidence = 0.85;
        }
        break;

      case "REVERT_TO_DEFAULT":
        // Check if it's a menu revert
        if (text.match(/menu/i)) {
          parameters.target = "menu";
          confidence = 0.9;
        }
        // Check if it's a store config revert
        else if (
          text.match(/store.*?config/i) ||
          text.match(/config/i) ||
          text.match(/store.*?(?:status|settings)/i)
        ) {
          parameters.target = "store_config";
          confidence = 0.9;
        }
        // Check if specific field is mentioned
        else {
          const fieldMatch =
            text.match(/revert\s+(.+?)\s+to\s+default/i) ||
            text.match(/reset\s+(.+?)\s+to\s+default/i);
          if (fieldMatch) {
            parameters.specificField = fieldMatch[1].trim();
            confidence = 0.9;
          } else {
            // General revert - assume store config
            parameters.target = "store_config";
            confidence = 0.8;
          }
        }
        break;

      case "UPDATE_WELCOME_MESSAGE":
        // Check for AI-generated catchy message requests first
        let catchyMatch = text.match(
          /(?:catchy|generate|create|make).*?welcome.*?(?:with|about|for)\s+(.+)/i
        );
        if (catchyMatch) {
          parameters.generateCatchy = true;
          parameters.theme = catchyMatch[1].trim();
          confidence = 0.9;
        } else {
          // Check for catchy message without explicit keywords (e.g., "catchy welcome message pizza")
          catchyMatch = text.match(/catchy.*?welcome.*?message\s+(.+)/i);
          if (catchyMatch) {
            parameters.generateCatchy = true;
            parameters.theme = catchyMatch[1].trim();
            confidence = 0.9;
          } else {
            // Extract welcome message from quotes (traditional method)
            const welcomeMessageMatch = text.match(/"(.+?)"/);
            if (welcomeMessageMatch) {
              parameters.welcomeMessage = welcomeMessageMatch[1];
              confidence = 0.9;
            }
          }
        }
        break;

      case "UPDATE_GIFT_CARD":
        // Check if enabling or disabling
        if (
          text.includes("enable") ||
          text.includes("turn on") ||
          text.includes("activate")
        ) {
          parameters.enabled = true;
          confidence = 0.85;
        } else if (
          text.includes("disable") ||
          text.includes("turn off") ||
          text.includes("deactivate")
        ) {
          parameters.enabled = false;
          confidence = 0.85;
        }

        // Extract min and max values
        const giftCardNumbers = this.extractNumbers(text);
        if (giftCardNumbers.length >= 2) {
          parameters.minValue = Math.min(...giftCardNumbers);
          parameters.maxValue = Math.max(...giftCardNumbers);
          confidence = 0.9;
        } else if (giftCardNumbers.length === 1) {
          if (text.includes("min")) {
            parameters.minValue = giftCardNumbers[0];
          } else if (text.includes("max")) {
            parameters.maxValue = giftCardNumbers[0];
          }
          confidence = 0.8;
        }
        break;

      case "UPDATE_LOYALTY_POINTS":
        // Check if enabling or disabling
        if (
          text.includes("enable") ||
          text.includes("turn on") ||
          text.includes("activate") ||
          text.includes("start")
        ) {
          parameters.enabled = true;
          confidence = 0.85;
        } else if (
          text.includes("disable") ||
          text.includes("turn off") ||
          text.includes("deactivate") ||
          text.includes("stop")
        ) {
          parameters.enabled = false;
          confidence = 0.85;
        }
        break;

      case "ADD_MENU_ITEM":
        // Extract item name from quotes
        let itemNameMatch = text.match(/"(.+?)"/);
        if (itemNameMatch) {
          parameters.itemName = itemNameMatch[1];
          confidence = 0.9;
        } else {
          // Try to extract without quotes
          itemNameMatch = text.match(
            /(?:add|create|new).*?(?:item|menu).*?(.+?)(?:\s+price|\s*$)/i
          );
          if (itemNameMatch) {
            parameters.itemName = itemNameMatch[1].trim();
            confidence = 0.8;
          }
        }

        // Extract price if present
        const priceNumbers = this.extractNumbers(text);
        if (priceNumbers.length > 0) {
          parameters.price = priceNumbers[0];
          confidence = 0.95;
        }

        // Extract category if mentioned
        const categoryMatch = text.match(/category\s+(.+?)(?:\s|$)/i);
        if (categoryMatch) {
          parameters.category = categoryMatch[1].trim();
        }
        break;

      case "UPDATE_MENU_ITEM":
        // Extract item name from quotes
        let updateItemMatch = text.match(/"(.+?)"/);
        if (updateItemMatch) {
          parameters.itemName = updateItemMatch[1];
          confidence = 0.9;
        }

        // Extract new price if present
        const updatePriceNumbers = this.extractNumbers(text);
        if (updatePriceNumbers.length > 0) {
          parameters.price = updatePriceNumbers[0];
          confidence = 0.95;
        }
        break;

      case "REMOVE_MENU_ITEM":
        // Extract item name from quotes
        let removeItemMatch = text.match(/"(.+?)"/);
        if (removeItemMatch) {
          parameters.itemName = removeItemMatch[1];
          confidence = 0.9;
        } else {
          // Try to extract without quotes
          removeItemMatch = text.match(
            /(?:remove|delete).*?(?:item|menu).*?(.+?)(?:\s+from|\s*$)/i
          );
          if (removeItemMatch) {
            parameters.itemName = removeItemMatch[1].trim();
            confidence = 0.8;
          }
        }
        break;

      case "TOGGLE_MENU_ITEM":
        // Extract item name from patterns - handle "make" patterns separately
        let makeItemMatch =
          text.match(/make.*?item.*?"(.+?)".*?(available|unavailable)/i) ||
          text.match(/make.*?item\s+(.+?)\s+(available|unavailable)/i);

        let toggleItemMatch =
          // Standard patterns with exact spelling
          text.match(/(enable|disable).*?item.*?"(.+?)"/i) || // "disable item "Pepsi""
          text.match(/(enable|disable).*?item\s+(.+)/i) || // "disable item pepsi"
          text.match(/turn\s+(on|off).*?item.*?"(.+?)"/i) ||
          text.match(/turn\s+(on|off).*?item\s+(.+)/i) ||
          text.match(/(available|unavailable).*?item.*?"(.+?)"/i) ||
          text.match(/(available|unavailable).*?item\s+(.+)/i) ||
          // Fuzzy patterns for misspellings
          text.match(
            /(enable|disable|disabel|disbale|diable).*?(itemp|itme|itm|ite|tem).*?"(.+?)"/i
          ) ||
          text.match(
            /(enable|disable|disabel|disbale|diable).*?(itemp|itme|itm|ite|tem)\s+(.+)/i
          ) ||
          text.match(/turn\s+(on|off).*?(itemp|itme|itm|ite|tem).*?"(.+?)"/i) ||
          text.match(/turn\s+(on|off).*?(itemp|itme|itm|ite|tem)\s+(.+)/i) ||
          // Patterns without "item" keyword (convenience patterns)
          text.match(
            /(disable|disabel|disbale|diable)\s+([a-zA-Z\s]+(?:biryani|curry|pizza|burger|drink|tea|coffee|chicken|mutton|fish|rice|naan))/i
          ) ||
          text.match(
            /(enable|enabel|enabl)\s+([a-zA-Z\s]+(?:biryani|curry|pizza|burger|drink|tea|coffee|chicken|mutton|fish|rice|naan))/i
          );

        if (makeItemMatch) {
          // For "make" patterns, item name is in group[1]
          parameters.itemName = makeItemMatch[1].trim();
          confidence = 0.9;
        } else if (toggleItemMatch) {
          // Extract item name from appropriate capture group
          let itemName = null;

          // Check which pattern matched and extract accordingly
          if (toggleItemMatch[0].match(/(enable|disable).*?item.*?"(.+?)"/i)) {
            // Standard quoted pattern: "disable item "mutton biryani""
            itemName = toggleItemMatch[2];
          } else if (
            toggleItemMatch[0].match(/(enable|disable).*?item\s+(.+)/i)
          ) {
            // Standard unquoted pattern: "disable item mutton biryani"
            itemName = toggleItemMatch[2];
          } else if (
            toggleItemMatch[0].match(
              /(enable|disable|disabel|disbale|diable).*?(itemp|itme|itm|ite|tem).*?"(.+?)"/i
            )
          ) {
            // Fuzzy quoted pattern: "disable itemp "mutton biryani""
            itemName = toggleItemMatch[3];
          } else if (
            toggleItemMatch[0].match(
              /(enable|disable|disabel|disbale|diable).*?(itemp|itme|itm|ite|tem)\s+(.+)/i
            )
          ) {
            // Fuzzy unquoted pattern: "disable itemp mutton biryani"
            itemName = toggleItemMatch[3];
          } else if (
            toggleItemMatch[0].match(
              /(disable|disabel|disbale|diable)\s+([a-zA-Z\s]+(?:biryani|curry|pizza|burger|drink|tea|coffee|chicken|mutton|fish|rice|naan))/i
            )
          ) {
            // Convenience pattern: "disable mutton biryani"
            itemName = toggleItemMatch[2];
          } else if (
            toggleItemMatch[0].match(
              /(enable|enabel|enabl)\s+([a-zA-Z\s]+(?:biryani|curry|pizza|burger|drink|tea|coffee|chicken|mutton|fish|rice|naan))/i
            )
          ) {
            // Convenience pattern: "enable mutton biryani"
            itemName = toggleItemMatch[2];
          }

          if (itemName) {
            parameters.itemName = itemName.trim();

            // Check if this was a corrected spelling and add feedback
            let originalText = text.toLowerCase();
            let corrections = [];

            // Only flag as corrections if misspellings were actually present
            if (
              originalText.includes("itemp") &&
              !originalText.includes("item ")
            )
              corrections.push("item");
            if (originalText.includes("itme") && !originalText.includes("item"))
              corrections.push("item");
            if (originalText.includes("itm ") && !originalText.includes("item"))
              corrections.push("item");
            if (originalText.includes("ite ") && !originalText.includes("item"))
              corrections.push("item");
            if (
              originalText.includes(" tem ") &&
              !originalText.includes("item")
            )
              corrections.push("item");
            if (
              originalText.includes("disabel") &&
              !originalText.includes("disable")
            )
              corrections.push("disable");
            if (
              originalText.includes("disbale") &&
              !originalText.includes("disable")
            )
              corrections.push("disable");
            if (
              originalText.includes("diable") &&
              !originalText.includes("disable")
            )
              corrections.push("disable");
            if (
              originalText.includes("enabel") &&
              !originalText.includes("enable")
            )
              corrections.push("enable");
            if (
              originalText.includes("enabl ") &&
              !originalText.includes("enable")
            )
              corrections.push("enable");

            if (corrections.length > 0) {
              parameters.correctedSpelling = true;
              parameters.corrections = corrections;
              confidence = 0.8; // Lower confidence for corrected spelling
            } else {
              confidence = 0.9; // High confidence for correct spelling
            }
          }
        }

        // Determine if enabling or disabling - check misspellings too
        if (
          text.includes("disable") ||
          text.includes("disabel") ||
          text.includes("disbale") ||
          text.includes("diable") ||
          text.includes("turn off") ||
          text.includes("unavailable") ||
          text.includes("deactivate")
        ) {
          parameters.available = false;
        } else if (
          text.includes("enable") ||
          text.includes("enabel") ||
          text.includes("enabl") ||
          text.includes("turn on") ||
          text.includes("available") ||
          text.includes("activate")
        ) {
          parameters.available = true;
        }
        break;

      case "TOGGLE_MENU_CATEGORY":
        // Extract category name from patterns
        let toggleCategoryMatch =
          // Original order patterns: "disable category drinks"
          text.match(/(enable|disable).*?(category|cat).*?"(.+?)"/i) || // "disable category "Drinks""
          text.match(/(enable|disable).*?(category|cat)\s+(.+)/i) || // "disable category Drinks"
          text.match(/turn\s+(on|off).*?(category|cat).*?"(.+?)"/i) ||
          text.match(/turn\s+(on|off).*?(category|cat)\s+(.+)/i) ||
          // Reverse order patterns: "disable drinks category"
          text.match(/(enable|disable)\s+(.+?)\s+(category|cat)$/i) || // "disable drinks category"
          text.match(/turn\s+(on|off)\s+(.+?)\s+(category|cat)$/i) || // "turn off drinks category"
          text.match(
            /make\s+(.+?)\s+(category|cat)\s+(available|unavailable)/i
          ) || // "make drinks category unavailable"
          // Fuzzy matching patterns for known categories
          text.match(
            /(enable|disable)\s+(drinks?|beverages?|beverage|drink|drings|bevs?)\s*$/i
          ) ||
          text.match(
            /turn\s+(on|off)\s+(drinks?|beverages?|beverage|drink|drings|bevs?)\s*$/i
          ) ||
          text.match(
            /(enable|disable)\s+(chips?|chip|crisps?|crisp|snacks?|snack)\s*$/i
          ) ||
          text.match(
            /turn\s+(on|off)\s+(chips?|chip|crisps?|crisp|snacks?|snack)\s*$/i
          ) ||
          text.match(
            /(enable|disable)\s+(biryani|biriyani|biriani|briyani|rice|rices?)\s*$/i
          ) ||
          text.match(
            /turn\s+(on|off)\s+(biryani|biriyani|biriani|briyani|rice|rices?)\s*$/i
          ) ||
          // Generic category patterns
          text.match(
            /(enable|disable)\s+(food|foods?|main|mains|desserts?|appetizers?|sides?|starters?|pizza|pizzas?|burgers?|burger|salads?|salad|sandwiches?|sandwich)\s*$/i
          ) ||
          text.match(
            /turn\s+(on|off)\s+(food|foods?|main|mains|desserts?|appetizers?|sides?|starters?|pizza|pizzas?|burgers?|burger|salads?|salad|sandwiches?|sandwich)\s*$/i
          );

        if (toggleCategoryMatch) {
          // Extract category name based on pattern type
          let categoryName;

          // Check if it's a reverse order pattern (category name comes first)
          if (
            toggleCategoryMatch[0].match(
              /(enable|disable)\s+(.+?)\s+(category|cat)$/i
            ) ||
            toggleCategoryMatch[0].match(
              /turn\s+(on|off)\s+(.+?)\s+(category|cat)$/i
            ) ||
            toggleCategoryMatch[0].match(
              /make\s+(.+?)\s+(category|cat)\s+(available|unavailable)/i
            )
          ) {
            // Reverse order: extract from group 2
            categoryName = toggleCategoryMatch[2];
          } else if (toggleCategoryMatch[3] || toggleCategoryMatch[4]) {
            // Original order: extract from group 3 or 4
            categoryName = toggleCategoryMatch[3] || toggleCategoryMatch[4];
          } else if (toggleCategoryMatch[2]) {
            // Fuzzy matching patterns: extract from group 2
            categoryName = toggleCategoryMatch[2];
          }

          if (categoryName) {
            // Normalize the category name and map common variations to actual category names
            categoryName = categoryName.trim().toLowerCase();

            // Map variations to actual category names
            const categoryMap = {
              // Drinks variations
              drink: "drinks",
              drings: "drinks", // common misspelling
              beverage: "drinks",
              beverages: "drinks",
              bev: "drinks",
              bevs: "drinks",

              // Chips variations
              chip: "chips",
              crisp: "chips",
              crisps: "chips",
              snack: "chips",
              snacks: "chips",

              // Biryani variations
              biriyani: "biryani",
              biriani: "biryani",
              briyani: "biryani",
              rice: "biryani",
              rices: "biryani",
            };

            parameters.categoryName = categoryMap[categoryName] || categoryName;
            confidence = 0.9;
          }
        }

        // Determine if enabling or disabling
        if (
          text.includes("enable") ||
          text.includes("turn on") ||
          text.includes("available") ||
          text.includes("activate")
        ) {
          parameters.available = true;
        } else if (
          text.includes("disable") ||
          text.includes("turn off") ||
          text.includes("unavailable") ||
          text.includes("deactivate")
        ) {
          parameters.available = false;
        }
        break;

      case "TOGGLE_MENU_SUBCATEGORY":
        // Extract subcategory name from quotes or simple text after enable/disable
        let toggleSubcategoryMatch =
          text.match(/"(.+?)"/) || text.match(/(enable|disable)\s+(.+)/i);
        if (toggleSubcategoryMatch) {
          // If we matched quotes, use the quoted text; otherwise use the text after enable/disable
          parameters.subcategoryName =
            toggleSubcategoryMatch[1] || toggleSubcategoryMatch[2];
          // If we captured the action word, extract the actual subcategory name
          if (toggleSubcategoryMatch[2]) {
            parameters.subcategoryName = toggleSubcategoryMatch[2];
          }
          parameters.subcategoryName = parameters.subcategoryName.trim();
          // Remove "subcategory" word if present
          parameters.subcategoryName = parameters.subcategoryName.replace(
            /\s*subcategory\s*$/i,
            ""
          );
          confidence = 0.9;
        }

        // Determine if enabling or disabling
        if (
          text.includes("enable") ||
          text.includes("turn on") ||
          text.includes("available") ||
          text.includes("activate")
        ) {
          parameters.available = true;
        } else if (
          text.includes("disable") ||
          text.includes("turn off") ||
          text.includes("unavailable") ||
          text.includes("deactivate")
        ) {
          parameters.available = false;
        }
        break;

      case "UPDATE_ITEM_PRICE":
        // Extract item name from quotes first (higher confidence)
        let priceItemMatch = text.match(/"(.+?)"/);
        if (priceItemMatch) {
          parameters.itemName = priceItemMatch[1];
          confidence = 0.9;
        } else {
          // Use the same enhanced patterns as in intent detection
          let enhancedMatch =
            text.match(
              /change\s+([a-zA-Z0-9\s]+?)\s+to\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i
            ) ||
            text.match(
              /update\s+([a-zA-Z0-9\s]+?)\s+to\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i
            ) ||
            text.match(
              /set\s+([a-zA-Z0-9\s]+?)\s+to\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i
            ) ||
            text.match(
              /change\s+([a-zA-Z0-9\s]+?)\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i
            ) ||
            text.match(
              /update\s+([a-zA-Z0-9\s]+?)\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i
            ) ||
            text.match(
              /set\s+([a-zA-Z0-9\s]+?)\s+(?:\$?\s*)?(\d+(?:\.\d{2})?)\s*\$?/i
            );

          if (enhancedMatch) {
            parameters.itemName = enhancedMatch[1].trim();
            parameters.price = parseFloat(enhancedMatch[2]);
            confidence = 0.9;
          } else {
            // Fallback to old patterns - price comes first (item name, price)
            let priceFirstMatch =
              text.match(
                /update.*?(?:item\s+)?price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i
              ) ||
              text.match(
                /change.*?(?:item\s+)?price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i
              ) ||
              text.match(
                /set.*?(?:item\s+)?price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i
              ) ||
              text.match(/price\s+([a-zA-Z0-9\s]+?)\s+(\d+(?:\.\d{2})?)/i);

            // Try patterns without quotes - item name comes first (item name, price)
            let itemFirstMatch =
              text.match(
                /update.*?([a-zA-Z0-9\s]+?)\s+price\s+(\d+(?:\.\d{2})?)/i
              ) ||
              text.match(
                /change.*?([a-zA-Z0-9\s]+?)\s+price\s+(\d+(?:\.\d{2})?)/i
              ) ||
              text.match(
                /set.*?([a-zA-Z0-9\s]+?)\s+price\s+(\d+(?:\.\d{2})?)/i
              );

            if (priceFirstMatch) {
              parameters.itemName = priceFirstMatch[1].trim();
              parameters.price = parseFloat(priceFirstMatch[2]);
              confidence = 0.85;
            } else if (itemFirstMatch) {
              parameters.itemName = itemFirstMatch[1].trim();
              parameters.price = parseFloat(itemFirstMatch[2]);
              confidence = 0.85;
            }
          }
        }

        // Extract price if not already set
        if (!parameters.price) {
          const itemPriceNumbers = this.extractNumbers(text);
          if (itemPriceNumbers.length > 0) {
            parameters.price = itemPriceNumbers[0];
            confidence = 0.95;
          }
        }
        break;

      case "GET_MENU":
        // Extract category if mentioned
        const menuCategoryMatch = text.match(
          /(?:category|type)\s+(.+?)(?:\s|$)/i
        );
        if (menuCategoryMatch) {
          parameters.category = menuCategoryMatch[1].trim();
        }

        // Check if only available items requested
        if (text.includes("available") && !text.includes("unavailable")) {
          parameters.available = true;
        }
        break;

      case "SEARCH_MENU":
        // Extract search query from quotes
        let searchMatch = text.match(/"(.+?)"/);
        if (searchMatch) {
          parameters.query = searchMatch[1];
          confidence = 0.9;
        } else {
          // Try to extract without quotes
          searchMatch = text.match(
            /(?:search|find|look).*?(?:for|menu).*?(.+?)(?:\s|$)/i
          );
          if (searchMatch) {
            parameters.query = searchMatch[1].trim();
            confidence = 0.8;
          }
        }
        break;

      case "EMAIL_SALES_REPORT":
        // Extract email address
        const emailMatch = text.match(
          /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i
        );
        if (emailMatch) {
          parameters.email = emailMatch[1];
          confidence = 0.9;
        }

        // Extract time period
        const periodMatch = text.match(
          /(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?)/i
        );
        if (periodMatch) {
          parameters.period = parseInt(periodMatch[1]);
          parameters.periodType = periodMatch[2]
            .toLowerCase()
            .replace(/s$/, ""); // Remove 's' from plural
          confidence = 0.95;
        } else {
          // Default to 7 days if no period specified
          parameters.period = 7;
          parameters.periodType = "day";
        }

        // Extract report format preference
        if (
          text.includes("csv") ||
          text.includes("excel") ||
          text.includes("xlsx")
        ) {
          parameters.format = text.includes("csv") ? "csv" : "excel";
        } else {
          parameters.format = "excel"; // Default format
        }
        break;

      case "UPDATE_STORE_COLORS":
        // Extract primary and secondary colors from regex match
        if (regexMatch && regexMatch.length >= 3) {
          let primary = regexMatch[1].trim();
          let secondary = regexMatch[2].trim();

          // Add # prefix if not present for hex colors
          if (/^[a-fA-F0-9]{6}$/.test(primary)) {
            primary = "#" + primary;
          }
          if (/^[a-fA-F0-9]{6}$/.test(secondary)) {
            secondary = "#" + secondary;
          }

          parameters.primary = primary;
          parameters.secondary = secondary;
          confidence = 0.9;
        }
        break;

      // Analytics intents - extract time period and limit
      case "GET_MOST_ORDERED":
      case "GET_SALES_SUMMARY":
      case "GET_DAILY_TRENDS":
      case "GET_CUSTOMER_ANALYTICS":
      case "GET_PAYMENT_ANALYTICS":
        // Extract time period
        const analyticsTimePeriodMatch = text.match(
          /(?:for\s+)?(?:last\s+)?(\d+)\s+(days?|weeks?|months?)/i
        );
        if (analyticsTimePeriodMatch) {
          parameters.period = parseInt(analyticsTimePeriodMatch[1]);
          parameters.periodType = analyticsTimePeriodMatch[2]
            .toLowerCase()
            .replace(/s$/, ""); // Remove 's' from plural

          // Convert to days
          if (parameters.periodType === "week") {
            parameters.days = parameters.period * 7;
          } else if (parameters.periodType === "month") {
            parameters.days = parameters.period * 30;
          } else {
            parameters.days = parameters.period;
          }

          confidence = 0.9;
        } else {
          // Default to 7 days if no period specified
          parameters.period = 7;
          parameters.periodType = "day";
          parameters.days = 7;
          confidence = 0.8;
        }

        // Extract limit for items
        if (intent === "GET_MOST_ORDERED") {
          const limitMatch = text.match(/(?:top|first|show)\s+(\d+)/i);
          if (limitMatch) {
            parameters.limit = parseInt(limitMatch[1]);
            confidence = 0.9;
          } else {
            parameters.limit = 10; // Default limit
          }
        }
        break;

      default:
        confidence = 0.7;
    }

    return {
      intent,
      confidence,
      parameters,
      originalText: text,
      regexMatch,
    };
  }

  /**
   * Validate extracted parameters
   */
  validateParameters(intent, parameters) {
    const errors = [];

    switch (intent) {
      case "CLOSE_STORE":
        if (!parameters.durationMinutes) {
          errors.push("Duration is required for closing store");
        } else if (
          parameters.durationMinutes < 1 ||
          parameters.durationMinutes > 1440
        ) {
          errors.push("Duration must be between 1 minute and 24 hours");
        }
        break;

      case "UPDATE_MINIMUM_ORDER":
        if (!parameters.minimumAmount) {
          errors.push("Minimum amount is required");
        } else if (
          parameters.minimumAmount < 0 ||
          parameters.minimumAmount > 1000
        ) {
          errors.push("Minimum amount must be between 0 and 1000");
        }
        break;

      case "UPDATE_STORE_HOURS":
        if (!parameters.openTime && !parameters.closeTime) {
          errors.push("At least one time (opening or closing) is required");
        }
        break;

      case "TOGGLE_SERVICE":
        if (!parameters.feature) {
          errors.push(
            "Service feature is required (collection, delivery, reservation, or loyalty)"
          );
        }
        if (parameters.enabled === undefined) {
          errors.push("Enable/disable action is required");
        }
        break;

      case "UPDATE_WELCOME_MESSAGE":
        // Check if either traditional message or AI generation parameters are provided
        if (!parameters.welcomeMessage && !parameters.generateCatchy) {
          errors.push(
            "Welcome message is required (use quotes around the message or request AI generation)"
          );
        } else if (
          parameters.welcomeMessage &&
          parameters.welcomeMessage.length > 200
        ) {
          errors.push("Welcome message must be 200 characters or less");
        } else if (parameters.generateCatchy && !parameters.theme) {
          errors.push("Theme is required for AI-generated welcome messages");
        }
        break;

      case "UPDATE_GIFT_CARD":
        if (parameters.enabled !== undefined) {
          // If just enabling/disabling, no other validation needed
        } else if (
          parameters.minValue !== undefined ||
          parameters.maxValue !== undefined
        ) {
          if (parameters.minValue !== undefined && parameters.minValue < 0) {
            errors.push("Minimum gift card value must be positive");
          }
          if (parameters.maxValue !== undefined && parameters.maxValue < 1) {
            errors.push("Maximum gift card value must be at least 1");
          }
          if (
            parameters.minValue !== undefined &&
            parameters.maxValue !== undefined &&
            parameters.minValue >= parameters.maxValue
          ) {
            errors.push("Minimum value must be less than maximum value");
          }
        } else {
          errors.push(
            "Please specify to enable/disable gift cards or provide min/max values"
          );
        }
        break;

      case "UPDATE_LOYALTY_POINTS":
        if (parameters.enabled === undefined) {
          errors.push("Please specify to enable or disable loyalty points");
        }
        break;

      case "ADD_MENU_ITEM":
        if (!parameters.itemName) {
          errors.push(
            "Item name is required (use quotes around the item name)"
          );
        } else if (parameters.itemName.length > 100) {
          errors.push("Item name must be 100 characters or less");
        }
        if (parameters.price !== undefined && parameters.price < 0) {
          errors.push("Price must be positive");
        }
        break;

      case "UPDATE_MENU_ITEM":
        if (!parameters.itemName) {
          errors.push(
            "Item name is required (use quotes around the item name)"
          );
        }
        if (parameters.price !== undefined && parameters.price < 0) {
          errors.push("Price must be positive");
        }
        break;

      case "REMOVE_MENU_ITEM":
        if (!parameters.itemName) {
          errors.push(
            "Item name is required (use quotes around the item name)"
          );
        }
        break;

      case "TOGGLE_MENU_ITEM":
        if (!parameters.itemName) {
          errors.push(
            "Item name is required (use quotes around the item name)"
          );
        }
        break;

      case "TOGGLE_MENU_CATEGORY":
        if (!parameters.categoryName) {
          errors.push("Category name is required");
        }
        break;

      case "TOGGLE_MENU_SUBCATEGORY":
        if (!parameters.subcategoryName) {
          errors.push("Subcategory name is required");
        }
        break;

      case "UPDATE_ITEM_PRICE":
        if (!parameters.itemName) {
          errors.push(
            "Item name is required (use quotes around the item name)"
          );
        }
        if (!parameters.price) {
          errors.push("New price is required");
        } else if (parameters.price < 0) {
          errors.push("Price must be positive");
        }
        break;

      case "SEARCH_MENU":
        if (!parameters.query) {
          errors.push(
            "Search query is required (use quotes around the search term)"
          );
        }
        break;

      case "EMAIL_SALES_REPORT":
        // Email is now optional - will use default if not provided
        if (parameters.email) {
          // Validate email format if provided
          const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
          if (!emailRegex.test(parameters.email)) {
            errors.push("Please provide a valid email address");
          }
        }

        if (
          parameters.period &&
          (parameters.period < 1 || parameters.period > 365)
        ) {
          errors.push("Report period must be between 1 and 365 days");
        }
        break;

      case "UPDATE_STORE_COLORS":
        if (!parameters.primary) {
          errors.push("Primary color is required");
        } else {
          // Validate hex color format or common color names
          const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
          const colorNames = [
            "red",
            "blue",
            "green",
            "yellow",
            "orange",
            "purple",
            "pink",
            "black",
            "white",
            "gray",
            "grey",
          ];
          if (
            !hexColorRegex.test(parameters.primary) &&
            !colorNames.includes(parameters.primary.toLowerCase())
          ) {
            errors.push(
              "Primary color must be a valid hex color (e.g., #FF6B35) or color name (e.g., red)"
            );
          }
        }

        if (!parameters.secondary) {
          errors.push("Secondary color is required");
        } else {
          // Validate hex color format or common color names
          const hexColorRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
          const colorNames = [
            "red",
            "blue",
            "green",
            "yellow",
            "orange",
            "purple",
            "pink",
            "black",
            "white",
            "gray",
            "grey",
          ];
          if (
            !hexColorRegex.test(parameters.secondary) &&
            !colorNames.includes(parameters.secondary.toLowerCase())
          ) {
            errors.push(
              "Secondary color must be a valid hex color (e.g., #2E86AB) or color name (e.g., blue)"
            );
          }
        }
        break;
    }

    return errors;
  }
}

module.exports = new NLPProcessor();
