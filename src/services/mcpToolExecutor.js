const storeConfigService = require("../database/storeConfigService");
const menuService = require("../database/menuService");
const orderAnalyticsService = require("./orderAnalyticsService");
const EmailService = require("./emailService");
const logger = require("../utils/logger");

class MCPToolExecutor {
  constructor() {
    this.emailService = new EmailService();
  }
  /**
   * Execute MCP tool based on intent and parameters
   */
  async executeTool(intent, parameters, storeId) {
    try {
      switch (intent) {
        case "CLOSE_STORE":
          return await this.closeStoreTemporarily(storeId, parameters);

        case "UPDATE_MINIMUM_ORDER":
          return await this.updateMinimumOrder(storeId, parameters);

        case "UPDATE_STORE_HOURS":
          return await this.updateStoreHours(storeId, parameters);

        case "TOGGLE_SERVICE":
          return await this.toggleServiceFeature(storeId, parameters);

        case "GET_STATUS":
          return await this.getStoreStatus(storeId);

        case "REOPEN_STORE":
          return await this.reopenStore(storeId);

        case "REVERT_TO_DEFAULT":
          return await this.revertToDefault(storeId, parameters);

        case "UPDATE_WELCOME_MESSAGE":
          return await this.updateWelcomeMessage(storeId, parameters);

        case "UPDATE_GIFT_CARD":
          return await this.updateGiftCardConfig(storeId, parameters);

        case "UPDATE_LOYALTY_POINTS":
          return await this.updateLoyaltyPoints(storeId, parameters);

        case "ADD_MENU_ITEM":
          return await this.addMenuItem(storeId, parameters);

        case "UPDATE_MENU_ITEM":
          return await this.updateMenuItem(storeId, parameters);

        case "REMOVE_MENU_ITEM":
          return await this.removeMenuItem(storeId, parameters);

        case "TOGGLE_MENU_ITEM":
          return await this.toggleMenuItem(storeId, parameters);

        case "TOGGLE_MENU_CATEGORY":
          return await this.toggleMenuCategory(storeId, parameters);

        case "TOGGLE_MENU_SUBCATEGORY":
          return await this.toggleMenuSubcategory(storeId, parameters);

        case "UPDATE_ITEM_PRICE":
          return await this.updateItemPrice(storeId, parameters);

        case "GET_MENU":
          return await this.getMenuItems(storeId, parameters);

        case "SEARCH_MENU":
          return await this.searchMenu(storeId, parameters);

        case "GET_MOST_ORDERED":
          return await this.getMostOrderedItems(storeId, parameters);

        case "GET_SALES_SUMMARY":
          return await this.getSalesSummary(storeId, parameters);

        case "GET_DAILY_TRENDS":
          return await this.getDailyTrends(storeId, parameters);

        case "GET_CUSTOMER_ANALYTICS":
          return await this.getCustomerAnalytics(storeId, parameters);

        case "GET_PAYMENT_ANALYTICS":
          return await this.getPaymentAnalytics(storeId, parameters);

        case "SEARCH_ORDERS":
          return await this.searchOrders(storeId, parameters);

        case "EMAIL_SALES_REPORT":
          return await this.emailSalesReport(storeId, parameters);

        case "UPDATE_STORE_COLORS":
          return await this.updateStoreColors(storeId, parameters);

        case "HELP":
          return this.getHelpMessage();

        default:
          throw new Error(`Unknown intent: ${intent}`);
      }
    } catch (error) {
      logger.error(`Error executing tool for intent ${intent}:`, error);
      throw error;
    }
  }

  /**
   * Tool: Close store temporarily
   */
  async closeStoreTemporarily(storeId, { durationMinutes, reason }) {
    const currentTime = Date.now();
    const reopenTime = currentTime + durationMinutes * 60 * 1000;

    const updateFields = {
      tempClosed: true,
      tempClosedTill: reopenTime,
      tempCloseMessage: reason || "Temporarily closed",
    };

    await storeConfigService.updateCurrentConfig(storeId, updateFields);

    const reopenTimeStr = new Date(reopenTime).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    return {
      success: true,
      message: `✅ Store temporarily closed for ${durationMinutes} minutes. Will automatically reopen at ${reopenTimeStr}.`,
      data: {
        closedUntil: reopenTime,
        duration: durationMinutes,
        reason: reason || "Temporarily closed",
      },
    };
  }

  /**
   * Tool: Update minimum order value
   */
  async updateMinimumOrder(storeId, { minimumAmount }) {
    const updateFields = {
      minimumOrderForDelivery: minimumAmount,
    };

    await storeConfigService.updateCurrentConfig(storeId, updateFields);

    return {
      success: true,
      message: `✅ Minimum delivery order updated to $${minimumAmount}.`,
      data: {
        minimumOrderForDelivery: minimumAmount,
      },
    };
  }

  /**
   * Tool: Update store hours
   */
  async updateStoreHours(storeId, { openTime, closeTime }) {
    const updateFields = {};

    if (openTime) updateFields.openTime = openTime;
    if (closeTime) updateFields.closeTime = closeTime;

    await storeConfigService.updateCurrentConfig(storeId, updateFields);

    let message = "✅ Store hours updated:";
    if (openTime) message += ` Opens at ${openTime}`;
    if (closeTime) message += ` Closes at ${closeTime}`;

    return {
      success: true,
      message,
      data: updateFields,
    };
  }

  /**
   * Tool: Update store color codes
   */
  async updateStoreColors(storeId, { primary, secondary }) {
    const updateFields = {
      storeColorCode: {
        primary: primary,
        secondary: secondary,
      },
    };

    await storeConfigService.updateCurrentConfig(storeId, updateFields);

    return {
      success: true,
      message: `🎨 Store colors updated: Primary - ${primary}, Secondary - ${secondary}`,
      data: updateFields,
    };
  }

  /**
   * Tool: Toggle service feature
   */
  async toggleServiceFeature(storeId, { feature, enabled }) {
    const fieldMap = {
      collection: "enableCollectionOrders",
      delivery: "enableDeliveryOrders",
      reservation: "enableTableReservation",
      loyalty: "loyaltyPointsEnabled",
      preorder: "preOrderEnabled",
      grouporder: "groupOrderEnabled",
    };

    const fieldName = fieldMap[feature];
    if (!fieldName) {
      throw new Error(`Invalid service feature: ${feature}`);
    }

    const updateFields = {
      [fieldName]: enabled,
    };

    await storeConfigService.updateCurrentConfig(storeId, updateFields);

    const action = enabled ? "enabled" : "disabled";
    const emoji = enabled ? "✅" : "❌";

    return {
      success: true,
      message: `${emoji} ${
        feature.charAt(0).toUpperCase() + feature.slice(1)
      } service ${action}.`,
      data: updateFields,
    };
  }

  /**
   * Tool: Get store status
   */
  async getStoreStatus(storeId) {
    const config = await storeConfigService.getStoreConfig(storeId);

    if (!config) {
      throw new Error(`Store not found with ID: ${storeId}`);
    }

    const current = config.current;
    const isOpen = this.isStoreCurrentlyOpen(current);
    const isTempClosed =
      current.tempClosed &&
      (current.tempClosedTill ? Date.now() < current.tempClosedTill : true);

    let status = "🏪 **Store Status**\n";
    status += `📍 Store: ${current.storeName}\n`;
    status += `⏰ Hours: ${current.openTime} - ${current.closeTime}\n`;

    if (isTempClosed) {
      const reopenTime = current.tempClosedTill
        ? new Date(current.tempClosedTill).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })
        : "manually";
      status += `🚪 Status: Temporarily Closed (reopens at ${reopenTime})\n`;
      status += `💬 Message: ${current.tempCloseMessage}\n`;
    } else {
      status += `🚪 Status: ${isOpen ? "Open" : "Closed"}\n`;
    }

    status += `💰 Min Delivery: $${current.minimumOrderForDelivery}\n`;
    status += `${current.enableCollectionOrders ? "✅" : "❌"} Collection: ${
      current.enableCollectionOrders ? "Enabled" : "Disabled"
    }\n`;
    status += `${current.enableDeliveryOrders ? "✅" : "❌"} Delivery: ${
      current.enableDeliveryOrders ? "Enabled" : "Disabled"
    }\n`;
    status += `${current.enableTableReservation ? "✅" : "❌"} Reservations: ${
      current.enableTableReservation ? "Enabled" : "Disabled"
    }\n`;

    // Add new configuration fields
    status += `💬 Welcome: "${current.welcomeMessage || "Not set"}"\n`;

    if (current.giftCard) {
      status += `🎁 Gift Cards: ${
        current.giftCard.enabled ? "Enabled" : "Disabled"
      }`;
      if (current.giftCard.enabled) {
        status += ` ($${current.giftCard.minValue}-$${current.giftCard.maxValue})`;
      }
      status += `\n`;
    } else {
      status += `🎁 Gift Cards: Not configured\n`;
    }

    status += `⭐ Loyalty Points: ${
      current.loyaltyPointsEnabled ? "Enabled" : "Disabled"
    }\n`;

    status += `📋 Pre-Orders: ${
      current.preOrderEnabled ? "Enabled" : "Disabled"
    }\n`;

    status += `👥 Group Orders: ${
      current.groupOrderEnabled ? "Enabled" : "Disabled"
    }\n`;

    if (current.storeColorCode) {
      status += `🎨 Store Colors: Primary - ${current.storeColorCode.primary}, Secondary - ${current.storeColorCode.secondary}\n`;
    } else {
      status += `🎨 Store Colors: Not configured\n`;
    }

    if (current.reservationSlots && current.reservationSlots.length > 0) {
      status += `📅 Reservation Slots: `;
      status += current.reservationSlots
        .map(
          (slot) => `${slot.start}-${slot.end} (${slot.maxReservations} spots)`
        )
        .join(", ");
    }

    return {
      success: true,
      message: status,
      data: config,
    };
  }

  /**
   * Tool: Reopen store
   */
  async reopenStore(storeId) {
    const config = await storeConfigService.getStoreConfig(storeId);

    if (!config) {
      throw new Error(`Store not found with ID: ${storeId}`);
    }

    if (!config.current.tempClosed) {
      return {
        success: true,
        message: "ℹ️ Store is already open.",
        data: { alreadyOpen: true },
      };
    }

    const updateFields = {
      tempClosed: false,
      tempClosedTill: null,
      tempCloseMessage: "",
    };

    await storeConfigService.updateCurrentConfig(storeId, updateFields);

    return {
      success: true,
      message: "✅ Store has been reopened and is now accepting orders.",
      data: updateFields,
    };
  }

  /**
   * Tool: Revert to default settings
   */
  async revertToDefault(storeId, { specificField, target } = {}) {
    try {
      // Handle menu revert
      if (target === "menu") {
        await menuService.revertMenuToDefault(storeId);
        return {
          success: true,
          message: "✅ Menu has been reverted to default configuration.",
          data: { revertedTarget: "menu" },
        };
      }

      // Handle store config revert (default behavior)
      await storeConfigService.revertToDefault(storeId, specificField);

      if (specificField) {
        return {
          success: true,
          message: `✅ ${specificField} has been reverted to default setting.`,
          data: { revertedField: specificField },
        };
      } else {
        return {
          success: true,
          message:
            "✅ All store settings have been reverted to default configuration.",
          data: { revertedAll: true },
        };
      }
    } catch (error) {
      logger.error(`Error reverting to default for ${storeId}:`, error);
      return {
        success: false,
        message: `❌ Failed to revert to default: ${error.message}`,
      };
    }
  }

  /**
   * Get help message with available commands
   */
  getHelpMessage() {
    const help = `🤖 **FVK Store Management Bot**

**Available Commands:**

🏪 **Store Status**
• \`/status\` - Get current store status
• \`status\` - Check store information

🚪 **Store Control**  
• \`close store for 10 mins\` - Temporarily close store
• \`reopen store\` - Reopen closed store
• \`/reopen\` - Reopen store command

⏰ **Hours Management**
• \`set hours 09:00 22:00\` - Set opening hours
• \`change opening time to 08:00\` - Set opening time
• \`set closing time to 23:00\` - Set closing time

💰 **Order Settings**
• \`set minimum order 15\` - Set min delivery amount
• \`change minimum order to 20\` - Update min order

🔧 **Service Control**
• \`enable delivery\` - Enable delivery service
• \`disable collection\` - Disable takeaway
• \`turn on reservations\` - Enable table booking

🔄 **Reset Settings**
• \`revert to default\` - Reset all to defaults
• \`reset minimum order to default\` - Reset specific field

💬 **Welcome Message**
• \`set welcome message "Welcome to our store!"\` - Update greeting
• \`change welcome message "Hello customers!"\` - Change welcome text

🎁 **Gift Cards**
• \`enable gift cards\` - Enable gift card feature
• \`disable gift cards\` - Disable gift cards
• \`set gift card minimum 10\` - Set minimum value
• \`set gift card maximum 100\` - Set maximum value
• \`gift card values 10 100\` - Set min and max values

⭐ **Loyalty Points**
• \`enable loyalty points\` - Turn on loyalty program
• \`disable loyalty points\` - Turn off loyalty program
• \`activate loyalty program\` - Enable loyalty system

🍽️ **Menu Management**
• \`show menu\` - Display all menu items
• \`get menu\` - View current menu
• \`add menu item "Pizza Margherita"\` - Add new menu item
• \`add "Pasta Carbonara" price 12.99\` - Add item with price
• \`remove menu item "Old Item"\` - Remove item from menu
• \`delete "Item Name" from menu\` - Delete menu item
• \`disable item "Burger"\` - Make item unavailable
• \`enable menu item "Salad"\` - Make item available
• \`update price "Pizza" 15.99\` - Change item price
• \`change price "Pasta" 11.50\` - Update item price
• \`search menu "pizza"\` - Find items by name
• \`find item "chicken"\` - Search menu items

📊 **Order Analytics**
• \`most ordered items\` - Top selling items
• \`popular items\` - Best selling items
• \`sales summary\` - Revenue and order statistics
• \`sales report\` - Business performance overview
• \`daily trends\` - Day-by-day order analysis
• \`customer analytics\` - Top customers and spending
• \`payment analytics\` - Payment method breakdown
• \`search orders "customer name"\` - Find orders by customer/item

📧 **Email Reports**
• \`send sales report to user@example.com\` - Email sales report
• \`email sales report for last 7 days to admin@store.com\` - Email with period
• \`send report for last 30 days to manager@company.com\` - Monthly report
• \`email sales summary to owner@restaurant.com\` - Quick summary email

❓ **Help**
• \`/help\` - Show this help message
• \`help\` - Display available commands

**Examples:**
• "Close the takeaway for 30 minutes"
• "Set minimum order value to 25" 
• "Enable delivery service"
• "Set welcome message \"Welcome to our amazing store!\""
• "Enable gift cards with minimum 10 and maximum 100"
• "Turn on loyalty points program"
• "Add menu item \"Chicken Burger\" price 8.99"
• "Remove \"Old Pizza\" from menu"
• "Update price \"Pasta\" 12.50"
• "Show menu"
• "What's the current status?"
• "Most ordered items"
• "Sales summary for last 7 days"
• "Top customers"
• "Payment analytics"
• "Search orders farhan"
• "Send sales report to manager@restaurant.com"
• "Email sales report for last 14 days to owner@store.com"`;

    return {
      success: true,
      message: help,
      data: { helpDisplayed: true },
    };
  }

  /**
   * Helper: Check if store is currently open based on time
   */
  isStoreCurrentlyOpen(settings) {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();

    const [openHours, openMinutes] = settings.openTime.split(":").map(Number);
    const [closeHours, closeMinutes] = settings.closeTime
      .split(":")
      .map(Number);

    const openTime = openHours * 60 + openMinutes;
    const closeTime = closeHours * 60 + closeMinutes;

    if (closeTime > openTime) {
      // Same day (e.g., 9:00 to 22:00)
      return currentTime >= openTime && currentTime <= closeTime;
    } else {
      // Crosses midnight (e.g., 22:00 to 02:00)
      return currentTime >= openTime || currentTime <= closeTime;
    }
  }

  /**
   * Tool: Update welcome message
   */
  async updateWelcomeMessage(
    storeId,
    { welcomeMessage, generateCatchy, theme }
  ) {
    try {
      const config = await storeConfigService.getStoreConfig(storeId);
      if (!config) {
        return {
          success: false,
          message: `❌ Store ${storeId} not found`,
        };
      }

      let finalMessage = welcomeMessage;

      // Generate catchy message if requested
      if (generateCatchy && theme) {
        finalMessage = this.generateCatchyWelcomeMessage(theme);
      }

      if (!finalMessage) {
        return {
          success: false,
          message: `❌ No welcome message provided. Use quotes for custom messages or specify a theme for AI generation.`,
        };
      }

      // Update the welcome message
      await storeConfigService.updateCurrentConfig(storeId, {
        welcomeMessage: finalMessage,
      });

      logger.info(
        `Updated welcome message for store ${storeId}: "${finalMessage}"`
      );

      const responseMessage = generateCatchy
        ? `✅ Generated and set catchy welcome message: "${finalMessage}"`
        : `✅ Welcome message updated to: "${finalMessage}"`;

      return {
        success: true,
        message: responseMessage,
        data: {
          storeId,
          welcomeMessage: finalMessage,
          generated: !!generateCatchy,
          theme: theme || null,
          updatedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      logger.error(
        `Error updating welcome message for store ${storeId}:`,
        error
      );
      return {
        success: false,
        message: "❌ Failed to update welcome message. Please try again.",
      };
    }
  }

  /**
   * Tool: Update gift card configuration
   */
  async updateGiftCardConfig(storeId, parameters) {
    try {
      const config = await storeConfigService.getStoreConfig(storeId);
      if (!config) {
        return {
          success: false,
          message: `❌ Store ${storeId} not found`,
        };
      }

      const updates = {};
      let message = "";

      // Handle enabled/disabled
      if (parameters.enabled !== undefined) {
        updates["giftCard.enabled"] = parameters.enabled;
        message += `Gift cards ${parameters.enabled ? "enabled" : "disabled"}`;
      }

      // Handle min/max values
      if (parameters.minValue !== undefined) {
        updates["giftCard.minValue"] = parameters.minValue;
        message += `${message ? ", " : ""}minimum value set to ${
          parameters.minValue
        }`;
      }

      if (parameters.maxValue !== undefined) {
        updates["giftCard.maxValue"] = parameters.maxValue;
        message += `${message ? ", " : ""}maximum value set to ${
          parameters.maxValue
        }`;
      }

      // Update the configuration
      await storeConfigService.updateCurrentConfig(storeId, updates);

      logger.info(`Updated gift card config for store ${storeId}:`, updates);

      return {
        success: true,
        message: `✅ Gift card configuration updated: ${message}`,
        data: {
          storeId,
          giftCardUpdates: updates,
          updatedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      logger.error(
        `Error updating gift card config for store ${storeId}:`,
        error
      );
      return {
        success: false,
        message:
          "❌ Failed to update gift card configuration. Please try again.",
      };
    }
  }

  /**
   * Tool: Update loyalty points configuration
   */
  async updateLoyaltyPoints(storeId, { enabled }) {
    try {
      const config = await storeConfigService.getStoreConfig(storeId);
      if (!config) {
        return {
          success: false,
          message: `❌ Store ${storeId} not found`,
        };
      }

      // Update loyalty points setting
      await storeConfigService.updateCurrentConfig(storeId, {
        loyaltyPointsEnabled: enabled,
      });

      logger.info(
        `${
          enabled ? "Enabled" : "Disabled"
        } loyalty points for store ${storeId}`
      );

      return {
        success: true,
        message: `✅ Loyalty points ${
          enabled ? "enabled" : "disabled"
        } for your store`,
        data: {
          storeId,
          loyaltyPointsEnabled: enabled,
          updatedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      logger.error(
        `Error updating loyalty points for store ${storeId}:`,
        error
      );
      return {
        success: false,
        message:
          "❌ Failed to update loyalty points setting. Please try again.",
      };
    }
  }

  /**
   * Generate a catchy welcome message based on theme
   */
  generateCatchyWelcomeMessage(theme) {
    const themeKeywords = theme
      .toLowerCase()
      .split(" ")
      .filter((word) => word.length > 2);

    // Welcome message templates based on common themes
    const templates = {
      pizza: [
        "🍕 Welcome to our pizza paradise! Get ready for a slice of heaven that'll make your taste buds dance!",
        "🍕 Ciao and welcome! Our hand-crafted pizzas are made with love and served with a smile. Buon appetito!",
        "🍕 Welcome pizza lover! From classic margherita to gourmet creations - we've got the perfect slice waiting for you!",
        "🍕 Step into our pizzeria paradise! Where every bite is a celebration of authentic flavors and crispy perfection!",
      ],
      burger: [
        "🍔 Welcome to burger bliss! Get ready to sink your teeth into juicy, mouth-watering perfection!",
        "🍔 Hey there, burger enthusiast! We're serving up happiness between two buns - welcome to flavor town!",
        "🍔 Welcome to our burger haven! Where every patty is grilled to perfection and every bite tells a delicious story!",
      ],
      coffee: [
        "☕ Welcome to our coffee corner! Where every cup is brewed with passion and served with warmth!",
        "☕ Hello coffee lover! Start your day right with our expertly crafted blends and cozy atmosphere!",
        "☕ Welcome to your daily dose of happiness! Premium beans, perfect brews, and friendly vibes await!",
      ],
      food: [
        "🍽️ Welcome to our culinary adventure! Where every dish is crafted with love and served with pride!",
        "🍽️ Hello food lover! Prepare your taste buds for an unforgettable journey of flavors and freshness!",
        "🍽️ Welcome to our kitchen of dreams! Where quality ingredients meet culinary passion!",
      ],
      restaurant: [
        "🍽️ Welcome to our restaurant family! Where great food meets warm hospitality!",
        "👨‍🍳 Welcome! We're delighted to serve you an extraordinary dining experience filled with flavor and joy!",
        "🌟 Welcome to our culinary home! Every meal is prepared with care, every guest treated like family!",
      ],
    };

    // Find matching theme
    let selectedTemplate = templates.food; // default

    for (const [key, messages] of Object.entries(templates)) {
      if (
        themeKeywords.some(
          (keyword) => keyword.includes(key) || key.includes(keyword)
        )
      ) {
        selectedTemplate = messages;
        break;
      }
    }

    // Check for specific food items mentioned
    if (
      themeKeywords.some((word) =>
        ["sushi", "japanese", "asian"].includes(word)
      )
    ) {
      selectedTemplate = [
        "🍣 Welcome to our Japanese kitchen! Experience authentic flavors and artful presentation!",
        "🥢 Konnichiwa! Welcome to our authentic Asian dining experience - fresh, flavorful, and unforgettable!",
      ];
    } else if (
      themeKeywords.some((word) =>
        ["mexican", "tacos", "burrito"].includes(word)
      )
    ) {
      selectedTemplate = [
        "🌮 ¡Bienvenidos! Welcome to our Mexican fiesta! Authentic flavors that'll transport you south of the border!",
        "🌶️ Welcome amigo! Get ready for a spicy adventure with our authentic Mexican cuisine!",
      ];
    } else if (
      themeKeywords.some((word) => ["indian", "curry", "spice"].includes(word))
    ) {
      selectedTemplate = [
        "🍛 Namaste! Welcome to our spice journey! Authentic Indian flavors that warm the heart and soul!",
        "🌶️ Welcome to our Indian kitchen! Where every curry tells a story and every spice sings with flavor!",
      ];
    }

    // If theme contains specific descriptive words, create custom message
    if (
      themeKeywords.some((word) =>
        ["fresh", "healthy", "organic"].includes(word)
      )
    ) {
      return "🌱 Welcome to our fresh & healthy kitchen! Where nutritious meets delicious in every bite!";
    }

    if (
      themeKeywords.some((word) => ["fast", "quick", "speedy"].includes(word))
    ) {
      return "⚡ Welcome to fast food done right! Quick service, quality ingredients, and flavors that won't disappoint!";
    }

    // Return a random template from the selected category
    return selectedTemplate[
      Math.floor(Math.random() * selectedTemplate.length)
    ];
  }

  /**
   * Tool: Add menu item
   */
  async addMenuItem(storeId, { itemName, price, category, description }) {
    try {
      const menuItem = {
        name: itemName,
        price: parseFloat(price) || 0,
        category: category || "Other",
        description: description || "",
        available: true,
      };

      const result = await menuService.addMenuItem(storeId, menuItem);

      return {
        success: true,
        message: `✅ Menu item "${itemName}" has been added successfully!${
          price ? ` Price: $${price}` : ""
        }${category ? ` Category: ${category}` : ""}`,
        data: result,
      };
    } catch (error) {
      logger.error("Error adding menu item:", error);
      return {
        success: false,
        message: `❌ Failed to add menu item "${itemName}". Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Update menu item
   */
  async updateMenuItem(
    storeId,
    { itemName, newName, price, category, description }
  ) {
    try {
      const updateData = {};
      if (newName) updateData.name = newName;
      if (price) updateData.price = parseFloat(price);
      if (category) updateData.category = category;
      if (description) updateData.description = description;

      const result = await menuService.updateMenuItem(
        storeId,
        itemName,
        updateData
      );

      if (result.matchedCount === 0) {
        return {
          success: false,
          message: `❌ Menu item "${itemName}" not found.`,
        };
      }

      return {
        success: true,
        message: `✅ Menu item "${itemName}" has been updated successfully!`,
        data: result,
      };
    } catch (error) {
      logger.error("Error updating menu item:", error);
      return {
        success: false,
        message: `❌ Failed to update menu item "${itemName}". Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Remove menu item
   */
  async removeMenuItem(storeId, { itemName }) {
    try {
      const result = await menuService.removeMenuItem(storeId, itemName);

      if (result.deletedCount === 0) {
        return {
          success: false,
          message: `❌ Menu item "${itemName}" not found.`,
        };
      }

      return {
        success: true,
        message: `✅ Menu item "${itemName}" has been removed from the menu.`,
        data: result,
      };
    } catch (error) {
      logger.error("Error removing menu item:", error);
      return {
        success: false,
        message: `❌ Failed to remove menu item "${itemName}". Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Toggle menu item availability
   */
  async toggleMenuItem(
    storeId,
    { itemName, available, correctedSpelling, corrections }
  ) {
    try {
      // If available is not explicitly provided, toggle it
      if (available === undefined) {
        // Get current item to toggle its availability
        const items = await menuService.getMenuItems(storeId, {
          name: itemName,
        });
        if (items.length === 0) {
          return {
            success: false,
            message: `❌ Menu item "${itemName}" not found.`,
          };
        }
        available = !items[0].available;
      } else {
        available =
          available === true ||
          available === "true" ||
          available === "enable" ||
          available === "on";
      }

      const result = await menuService.toggleItemAvailability(
        storeId,
        itemName,
        available
      );

      if (result.matchedCount === 0) {
        return {
          success: false,
          message: `❌ Menu item "${itemName}" not found.`,
        };
      }

      const status = available ? "enabled" : "disabled";
      let message = `✅ Menu item "${itemName}" has been ${status}.`;

      // Add spelling correction feedback if corrections were made
      if (correctedSpelling && corrections && corrections.length > 0) {
        const correctionText = corrections.join(", ");
        message += `\n📝 Note: I corrected the spelling (${correctionText}).`;
      }

      return {
        success: true,
        message: message,
        data: result,
      };
    } catch (error) {
      logger.error("Error toggling menu item:", error);
      return {
        success: false,
        message: `❌ Failed to toggle menu item "${itemName}". Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Update item price
   */
  async updateItemPrice(storeId, { itemName, price }) {
    try {
      const newPrice = parseFloat(price);
      if (isNaN(newPrice) || newPrice < 0) {
        return {
          success: false,
          message: `❌ Invalid price. Please provide a valid number greater than 0.`,
        };
      }

      const result = await menuService.updateItemPrice(
        storeId,
        itemName,
        newPrice
      );

      if (result.matchedCount === 0) {
        return {
          success: false,
          message: `❌ Menu item "${itemName}" not found.`,
        };
      }

      return {
        success: true,
        message: `✅ Price for "${itemName}" has been updated to $${newPrice.toFixed(
          2
        )}.`,
        data: result,
      };
    } catch (error) {
      logger.error("Error updating item price:", error);
      return {
        success: false,
        message: `❌ Failed to update price for "${itemName}". Error: ${error.message}`,
      };
    }
  }

  /**
   * Generate full menu for testing length
   */
  generateFullMenu(groupedItems, totalItemCount) {
    let message = `📋 **Current Menu** (${totalItemCount} items):\n\n`;

    for (const [cat, catItems] of Object.entries(groupedItems)) {
      message += this.formatCategorySection(cat, catItems);
    }

    return message.trim();
  }

  /**
   * Generate condensed menu with category summaries for large menus
   */
  generateCondensedMenu(groupedItems, totalItemCount) {
    let message = `📋 **Menu Summary** (${totalItemCount} items total)\n\n`;
    message += `ℹ️ *Large menu detected - showing category overview*\n`;
    message += `💡 *Use "show [category name]" to see specific category details*\n\n`;

    // Show category summaries
    for (const [cat, catItems] of Object.entries(groupedItems)) {
      const categoryDisabled = catItems[0]?.categoryDisabled;
      const categoryMark = categoryDisabled ? " ❌" : "";
      const availableItems = catItems.filter(
        (item) => item.available && !item.categoryDisabled
      );

      message += `**${cat}${categoryMark}** - ${catItems.length} items`;

      if (categoryDisabled) {
        message += ` (Category Disabled)`;
      } else {
        message += ` (${availableItems.length} available)`;
      }

      // Show price range if items have prices
      const pricesAvailable = catItems.filter(
        (item) => item.price && item.price > 0
      );
      if (pricesAvailable.length > 0) {
        const prices = pricesAvailable.map((item) => item.price);
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        if (minPrice === maxPrice) {
          message += ` - $${minPrice.toFixed(2)}`;
        } else {
          message += ` - $${minPrice.toFixed(2)} - $${maxPrice.toFixed(2)}`;
        }
      }

      message += `\n`;
    }

    message += `\n� **Quick Commands:**\n`;
    message += `• "show [category]" - View specific category\n`;
    message += `• "search [item]" - Find specific items\n`;
    message += `• "set [item] price [amount]" - Update prices\n`;

    return message;
  }

  /**
   * Format a complete category section with all its subcategories and items
   */
  formatCategorySection(cat, catItems) {
    // Check if this category is disabled
    const categoryDisabled = catItems[0]?.categoryDisabled;
    const categoryMark = categoryDisabled ? " ❌" : "";

    let section = `**${cat}${categoryMark}**${
      categoryDisabled ? " (Disabled)" : ""
    }\n`;

    // Group items by subcategory within this category
    const groupedSubcategories = catItems.reduce((subGroups, item) => {
      const subcat = item.subcategory || "Other";
      if (!subGroups[subcat]) subGroups[subcat] = [];
      subGroups[subcat].push(item);
      return subGroups;
    }, {});

    for (const [subcat, subcatItems] of Object.entries(groupedSubcategories)) {
      // Check if this subcategory is disabled
      const subcategoryDisabled = subcatItems[0]?.subcategoryDisabled;
      const subcategoryMark = subcategoryDisabled ? " ❌" : "";

      if (Object.keys(groupedSubcategories).length > 1) {
        section += `  **${subcat}${subcategoryMark}**${
          subcategoryDisabled ? " (Disabled)" : ""
        }\n`;
      }

      subcatItems.forEach((item) => {
        let status = "✅";
        let disabledReason = "";

        if (item.categoryDisabled) {
          status = "❌";
          disabledReason = " (Category Disabled)";
        } else if (item.subcategoryDisabled) {
          status = "❌";
          disabledReason = " (Subcategory Disabled)";
        } else if (item.itemDisabled) {
          status = "❌";
          disabledReason = " (Item Disabled)";
        } else if (!item.available) {
          status = "❌";
          disabledReason = " (Unavailable)";
        }

        const price = item.price
          ? `$${item.price.toFixed(2)}`
          : "Price not set";
        const prefix =
          Object.keys(groupedSubcategories).length > 1 ? "    " : "  ";
        section += `${prefix}${status} ${
          item.name
        } - ${price}${disabledReason}${
          item.description ? `\n${prefix}   📝 ${item.description}` : ""
        }\n`;
      });
    }
    section += "\n";

    return section;
  }

  /**
   * Tool: Get menu items
   */
  async getMenuItems(storeId, parameters = {}) {
    try {
      const { category, available } = parameters;
      const filter = {};

      if (category) filter.category = category;
      if (available !== undefined) {
        filter.available =
          available === true ||
          available === "true" ||
          available === "available";
      }

      const items = await menuService.getMenuItems(storeId, filter);

      if (items.length === 0) {
        return {
          success: true,
          message: `📋 No menu items found${
            category ? ` in category "${category}"` : ""
          }.`,
          data: [],
        };
      }

      // Group items by category
      const groupedItems = items.reduce((groups, item) => {
        const cat = item.category || "Other";
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(item);
        return groups;
      }, {});

      // Check if the full menu would be too long for Telegram
      const fullMenuTest = this.generateFullMenu(groupedItems, items.length);

      if (fullMenuTest.length > 4096) {
        // Generate condensed menu with category summaries
        return {
          success: true,
          message: this.generateCondensedMenu(groupedItems, items.length),
          data: items,
        };
      }

      // Return full menu if it fits within Telegram limits
      return {
        success: true,
        message: fullMenuTest,
        data: items,
      };
    } catch (error) {
      logger.error("Error getting menu items:", error);
      return {
        success: false,
        message: `❌ Failed to retrieve menu items. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Search menu items
   */
  async searchMenu(storeId, { query }) {
    try {
      const results = await menuService.searchMenuItems(storeId, query);

      if (results.length === 0) {
        return {
          success: true,
          message: `🔍 No menu items found matching "${query}".`,
          data: [],
        };
      }

      let message = `🔍 **Search Results for "${query}"** (${results.length} items):\n\n`;

      results.forEach((item) => {
        const status = item.available ? "✅" : "❌";
        const price = item.price
          ? `$${item.price.toFixed(2)}`
          : "Price not set";
        message += `${status} **${item.name}** - ${price}\n`;
        if (item.category) message += `   📂 Category: ${item.category}\n`;
        if (item.description) message += `   📝 ${item.description}\n`;
        message += "\n";
      });

      return {
        success: true,
        message: message.trim(),
        data: results,
      };
    } catch (error) {
      logger.error("Error searching menu:", error);
      return {
        success: false,
        message: `❌ Failed to search menu. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Toggle menu category (enable/disable entire category)
   */
  async toggleMenuCategory(storeId, { categoryName, available }) {
    try {
      // Determine availability based on action
      let isAvailable = available;
      if (typeof available === "string") {
        isAvailable = ["enable", "on", "available", "true"].includes(
          available.toLowerCase()
        );
      }

      const result = await menuService.toggleCategory(
        storeId,
        categoryName,
        isAvailable
      );

      if (result.matchedCount === 0) {
        return {
          success: false,
          message: `❌ Category "${categoryName}" not found.`,
        };
      }

      const status = isAvailable ? "enabled" : "disabled";
      return {
        success: true,
        message: `✅ Category "${categoryName}" has been ${status}.`,
        data: result,
      };
    } catch (error) {
      logger.error("Error toggling menu category:", error);
      return {
        success: false,
        message: `❌ Failed to toggle category "${categoryName}". Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Toggle menu subcategory (enable/disable entire subcategory)
   */
  async toggleMenuSubcategory(storeId, { subcategoryName, available }) {
    try {
      // Determine availability based on action
      let isAvailable = available;
      if (typeof available === "string") {
        isAvailable = ["enable", "on", "available", "true"].includes(
          available.toLowerCase()
        );
      }

      const result = await menuService.toggleSubcategory(
        storeId,
        subcategoryName,
        isAvailable
      );

      if (result.matchedCount === 0) {
        return {
          success: false,
          message: `❌ Subcategory "${subcategoryName}" not found.`,
        };
      }

      const status = isAvailable ? "enabled" : "disabled";
      return {
        success: true,
        message: `✅ Subcategory "${subcategoryName}" has been ${status}.`,
        data: result,
      };
    } catch (error) {
      logger.error("Error toggling menu subcategory:", error);
      return {
        success: false,
        message: `❌ Failed to toggle subcategory "${subcategoryName}". Error: ${error.message}`,
      };
    }
  }

  // Order Analytics Methods

  /**
   * Tool: Get most ordered items
   */
  async getMostOrderedItems(storeId, { days = 7, limit = 10 } = {}) {
    try {
      const result = await orderAnalyticsService.getMostOrderedItems(
        storeId,
        days,
        limit
      );

      if (!result.success || result.items.length === 0) {
        return {
          success: true,
          message: `📊 No order data found for the last ${days} days.`,
        };
      }

      let message = `📊 **Most Ordered Items (${result.period})**\n\n`;

      result.items.forEach((item, index) => {
        message += `${index + 1}. **${item.itemName}**\n`;
        message += `   • Quantity: ${item.totalQuantity}\n`;
        message += `   • Revenue: $${item.totalRevenue.toFixed(2)}\n`;
        message += `   • Orders: ${item.orderCount}\n`;
        message += `   • Avg per order: ${item.avgQuantityPerOrder}\n\n`;
      });

      return {
        success: true,
        message: message.trim(),
        data: result,
      };
    } catch (error) {
      logger.error("Error getting most ordered items:", error);
      return {
        success: false,
        message: `❌ Failed to get order analytics. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Get sales summary
   */
  async getSalesSummary(storeId, { days = 7 } = {}) {
    try {
      const result = await orderAnalyticsService.getSalesSummary(storeId, days);

      if (!result.success) {
        return {
          success: true,
          message: `📊 No sales data found for the last ${days} days.`,
        };
      }

      const s = result.summary;
      let message = `📊 **Sales Summary (${result.period})**\n\n`;
      message += `💰 **Revenue Overview:**\n`;
      message += `   • Total Revenue: $${s.totalRevenue.toFixed(2)}\n`;
      message += `   • Total Orders: ${s.totalOrders}\n`;
      message += `   • Average Order Value: $${s.averageOrderValue}\n\n`;

      message += `🚚 **Order Types:**\n`;
      message += `   • Delivery: ${s.deliveryOrders} (${s.deliveryPercentage}%)\n`;
      message += `   • Pickup: ${s.pickupOrders}\n\n`;

      message += `💳 **Payment Methods:**\n`;
      message += `   • Online: ${s.onlinePayments} (${s.onlinePaymentPercentage}%)\n`;
      message += `   • Cash: ${s.cashPayments}\n\n`;

      message += `💸 **Other:**\n`;
      message += `   • Delivery Charges: $${s.totalDeliveryCharges.toFixed(
        2
      )}\n`;
      message += `   • Offers/Discounts: $${s.totalOffers.toFixed(2)}`;

      return {
        success: true,
        message: message,
        data: result,
      };
    } catch (error) {
      logger.error("Error getting sales summary:", error);
      return {
        success: false,
        message: `❌ Failed to get sales summary. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Get daily order trends
   */
  async getDailyTrends(storeId, { days = 7 } = {}) {
    try {
      const result = await orderAnalyticsService.getDailyOrderTrends(
        storeId,
        days
      );

      if (!result.success || result.trends.length === 0) {
        return {
          success: true,
          message: `📊 No trend data found for the last ${days} days.`,
        };
      }

      let message = `📈 **Daily Order Trends (${result.period})**\n\n`;

      result.trends.forEach((day) => {
        message += `📅 **${day.date}**\n`;
        message += `   • Orders: ${day.orderCount}\n`;
        message += `   • Revenue: $${day.totalRevenue}\n`;
        message += `   • Avg Order: $${day.averageOrderValue}\n\n`;
      });

      return {
        success: true,
        message: message.trim(),
        data: result,
      };
    } catch (error) {
      logger.error("Error getting daily trends:", error);
      return {
        success: false,
        message: `❌ Failed to get daily trends. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Get customer analytics
   */
  async getCustomerAnalytics(storeId, { days = 30 } = {}) {
    try {
      const result = await orderAnalyticsService.getCustomerAnalytics(
        storeId,
        days
      );

      if (!result.success || result.topCustomers.length === 0) {
        return {
          success: true,
          message: `📊 No customer data found for the last ${days} days.`,
        };
      }

      let message = `👥 **Top Customers (${result.period})**\n\n`;

      result.topCustomers.forEach((customer, index) => {
        message += `${index + 1}. **${customer.name}**\n`;
        message += `   • Phone: ${customer.phone}\n`;
        message += `   • Orders: ${customer.orderCount}\n`;
        message += `   • Total Spent: $${customer.totalSpent}\n`;
        message += `   • Avg Order: $${customer.averageOrderValue}\n\n`;
      });

      return {
        success: true,
        message: message.trim(),
        data: result,
      };
    } catch (error) {
      logger.error("Error getting customer analytics:", error);
      return {
        success: false,
        message: `❌ Failed to get customer analytics. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Get payment analytics
   */
  async getPaymentAnalytics(storeId, { days = 30 } = {}) {
    try {
      const result = await orderAnalyticsService.getPaymentAnalytics(
        storeId,
        days
      );

      if (!result.success) {
        return {
          success: true,
          message: `📊 No payment data found for the last ${days} days.`,
        };
      }

      const pm = result.paymentMethods;
      let message = `💳 **Payment Analytics (${result.period})**\n\n`;

      message += `**Card Payments:**\n`;
      message += `   • Amount: $${pm.card.amount.toFixed(2)}\n`;
      message += `   • Orders: ${pm.card.orders} (${pm.card.percentage}%)\n\n`;

      message += `**Cash Payments:**\n`;
      message += `   • Amount: $${pm.cash.amount.toFixed(2)}\n`;
      message += `   • Orders: ${pm.cash.orders} (${pm.cash.percentage}%)\n\n`;

      message += `**Wallet Payments:**\n`;
      message += `   • Amount: $${pm.wallet.amount.toFixed(2)}\n`;
      message += `   • Orders: ${pm.wallet.orders} (${pm.wallet.percentage}%)\n\n`;

      message += `**Gift Card Payments:**\n`;
      message += `   • Amount: $${pm.giftCard.amount.toFixed(2)}\n`;
      message += `   • Orders: ${pm.giftCard.orders} (${pm.giftCard.percentage}%)`;

      return {
        success: true,
        message: message,
        data: result,
      };
    } catch (error) {
      logger.error("Error getting payment analytics:", error);
      return {
        success: false,
        message: `❌ Failed to get payment analytics. Error: ${error.message}`,
      };
    }
  }

  /**
   * Tool: Search orders
   */
  async searchOrders(storeId, { searchTerm, limit = 20 } = {}) {
    try {
      if (!searchTerm) {
        return {
          success: false,
          message:
            "❌ Please provide a search term (customer name, phone, email, item name, or date).",
        };
      }

      const result = await orderAnalyticsService.searchOrders(
        storeId,
        searchTerm,
        limit
      );

      if (!result.success || result.orders.length === 0) {
        return {
          success: true,
          message: `🔍 No orders found matching "${searchTerm}".`,
        };
      }

      let message = `🔍 **Search Results for "${searchTerm}"**\n\n`;

      result.orders.forEach((order, index) => {
        message += `${index + 1}. **Order #${order.orderId}**\n`;
        message += `   • Customer: ${order.customer}\n`;
        message += `   • Items: ${order.items.join(", ")}\n`;
        message += `   • Total: $${order.total}\n`;
        message += `   • Type: ${order.type} | Mode: ${order.mode}\n`;
        message += `   • Date: ${order.date}\n\n`;
      });

      return {
        success: true,
        message: message.trim(),
        data: result,
      };
    } catch (error) {
      logger.error("Error searching orders:", error);
      return {
        success: false,
        message: `❌ Failed to search orders. Error: ${error.message}`,
      };
    }
  }

  /**
   * Email Sales Report
   */
  async emailSalesReport(storeId, parameters) {
    try {
      const {
        email,
        period = 7,
        periodType = "day",
        format = "excel",
      } = parameters;

      // Email is now optional - will use default if not provided
      let emailAddress = email;
      let emailNote = "";

      if (!email) {
        emailAddress = "arunkumar.a@foodhub.com"; // Default email
        emailNote = " (using default email address)";
      } else {
        // Validate email format if provided
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!emailRegex.test(email)) {
          return {
            success: false,
            message: "❌ Please provide a valid email address.",
          };
        }
      }

      logger.info(
        `📧 Generating sales report for store ${storeId}, period: ${period} ${periodType}(s), email: ${emailAddress}, format: ${format}`
      );

      // Calculate date range
      let days = period;
      if (periodType === "week") {
        days = period * 7;
      } else if (periodType === "month") {
        days = period * 30;
      }

      // Get comprehensive sales data
      const salesSummary = await orderAnalyticsService.getSalesSummary(
        storeId,
        days
      );
      const topItems = await orderAnalyticsService.getMostOrderedItems(
        storeId,
        { limit: 10, days }
      );
      const dailyTrends = await orderAnalyticsService.getDailyOrderTrends(
        storeId,
        days
      );
      const customerAnalytics =
        await orderAnalyticsService.getCustomerAnalytics(storeId, days);

      // Get enhanced analytics data
      const paymentsByMethod =
        await orderAnalyticsService.getTotalPaymentsByMethod(storeId, days);
      const totalRefunds = await orderAnalyticsService.getTotalRefundAmount(
        storeId,
        days
      );
      const topSellingItems = await orderAnalyticsService.getTopSellingItems(
        storeId,
        days,
        10
      );
      const frequentCustomers =
        await orderAnalyticsService.getFrequentCustomers(storeId, days, 10);
      const popularItems = await orderAnalyticsService.getPopularItems(
        storeId,
        days,
        10
      );
      const topSpendingCustomers =
        await orderAnalyticsService.getTopSpendingCustomers(storeId, days, 10);

      if (!salesSummary.success) {
        return {
          success: false,
          message: `❌ Failed to generate sales data: ${salesSummary.message}`,
        };
      }

      // Combine all data for the report
      const reportData = {
        summary: {
          ...salesSummary.summary,
          period: `Last ${period} ${periodType}${period > 1 ? "s" : ""}`,
        },
        topItems: topItems.success ? topItems.items : [],
        dailyTrends: dailyTrends.success ? dailyTrends.trends : [],
        customerSummary: customerAnalytics.success
          ? customerAnalytics.summary
          : null,
        // Enhanced metrics
        paymentsByMethod: paymentsByMethod.success
          ? paymentsByMethod.paymentsByMethod
          : {},
        totalRefunds: totalRefunds.success ? totalRefunds.refunds : {},
        topSellingItems: topSellingItems.success
          ? topSellingItems.topSellingItems
          : [],
        frequentCustomers: frequentCustomers.success
          ? frequentCustomers.frequentCustomers
          : [],
        popularItems: popularItems.success ? popularItems.popularItems : [],
        topSpendingCustomers: topSpendingCustomers.success
          ? topSpendingCustomers.topSpendingCustomers
          : [],
      };

      // Determine report type name
      const reportType = `Sales Report - Last ${period} ${
        periodType.charAt(0).toUpperCase() + periodType.slice(1)
      }${period > 1 ? "s" : ""}`;

      // Send the email with report
      const emailResult = await this.emailService.sendSalesReport(
        emailAddress,
        reportData,
        reportType,
        format
      );

      if (emailResult.success) {
        return {
          success: true,
          message: `📧 ✅ Sales report successfully sent to ${emailAddress}${emailNote}!\n\n📊 **Report Summary:**\n• Period: ${
            reportData.summary.period
          }\n• Total Orders: ${
            reportData.summary.totalOrders
          }\n• Total Revenue: $${Number(
            reportData.summary.totalRevenue
          ).toFixed(
            2
          )}\n• Format: ${format.toUpperCase()}\n\nThe detailed report has been sent as an attachment.`,
          data: {
            email: emailAddress,
            reportType,
            format,
            summary: reportData.summary,
          },
        };
      } else {
        return {
          success: false,
          message: `❌ Failed to send sales report: ${emailResult.message}`,
        };
      }
    } catch (error) {
      logger.error("Error sending sales report email:", error);
      return {
        success: false,
        message: `❌ Failed to send sales report. Error: ${error.message}`,
      };
    }
  }
}

module.exports = new MCPToolExecutor();
